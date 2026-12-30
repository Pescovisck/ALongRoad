import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { MapPin, Moon, Sun, X } from 'lucide-react';
import { Toaster, toast } from 'sonner';
import { AboutDialog } from './components/AboutDialog';
import { AddPinDialog } from './components/AddPinDialog';
import { CommandPalette } from './components/CommandPalette';
import { LightboxDialog } from './components/LightboxDialog';
import { MapContextMenu } from './components/MapContextMenu';
import { Sidebar } from './components/Sidebar';
import { StepHud } from './components/StepHud';
import { StorageDialog } from './components/StorageDialog';
import { WelcomeDialog } from './components/WelcomeDialog';
import {
  CHECKLIST_REQUIREMENTS_MAP,
  STORY_MISSIONS,
} from './data/checklistData';
import {
  findOrderedSecretByCategories,
  findOrderedSecretByCategory,
  SECRET_ROUTES,
} from './data/secretsRoutesData';
import {
  loadCoreMapData,
  loadDeferredGtadbLandmarks,
  loadDeferredVehicleSpawns,
} from './data/dataLoader';
import {
  ACHIEVEMENT_CATEGORY_KEY,
  getTrophyFilterCategories,
  getTrophyMarkerId,
  TROPHIES_BY_ID,
} from './data/trophiesData';
import { MapController, type MapCallbacks } from './map/MapController';
import {
  buildCategoryRoute,
  buildOrderedRoute,
  buildRegionalCombinedRoute,
  buildRequirementRoute,
  buildTrophyRoute,
} from './routing/routeOptimizer';
import {
  computeProgress,
  createDefaultState,
  getMarkerMissionSubItems,
  isMarkerCompleted,
  loadState,
  mergeAppStates,
  parseBackupJson,
  saveStateDebounced,
  saveStateImmediate,
  summarizeStateStorage,
} from './state/store';
import {
  createP2PSyncSession,
  decodeSnapshotPayload,
  generateQrDataUrl,
  generateSyncCredentials,
  parseSyncHash,
  type P2PSyncMode,
  type P2PSyncSession,
  type SyncRole,
  type SyncStatus,
} from './sync/p2pSync';
import type {
  ActiveRoute,
  AppState,
  GameMarker,
  GuideStepDef,
  LoadedMapData,
  MapStyleId,
  SecretRouteDef,
  SidebarTab,
  TravelMode,
  ZoneId,
} from './types';

function rebuildNonOrderedRoute(
  curRoute: ActiveRoute,
  data: LoadedMapData,
  nextState: AppState,
  startPt: { x: number; y: number; label?: string } | null
): ActiveRoute | null {
  const mode = nextState.settings.travelMode;
  if (curRoute.sourceMeta?.kind === 'trophy') {
    return buildTrophyRoute(
      curRoute.sourceMeta.trophyId,
      data,
      nextState,
      startPt,
      mode
    );
  }
  if (curRoute.sourceMeta?.kind === 'regional_sweep') {
    return buildRegionalCombinedRoute(
      curRoute.sourceMeta.zoneId,
      data,
      nextState,
      startPt,
      mode
    );
  }
  if (curRoute.sourceMeta?.kind === 'categories') {
    return buildCategoryRoute(
      curRoute.sourceMeta.categoryKeys,
      curRoute.title,
      curRoute.subtitle,
      data,
      nextState,
      startPt,
      curRoute.sourceMeta.requirementIds ?? curRoute.requirementIds,
      mode
    );
  }
  if (
    curRoute.sourceMeta?.kind === 'requirement' ||
    curRoute.requirementIds.length > 0
  ) {
    const reqIds =
      curRoute.sourceMeta?.kind === 'requirement'
        ? curRoute.sourceMeta.requirementIds
        : curRoute.requirementIds;
    return buildRequirementRoute(
      reqIds,
      curRoute.title,
      curRoute.subtitle,
      data,
      nextState,
      startPt,
      mode
    );
  }
  const cats = Array.from(
    new Set(curRoute.stops.map((s) => s.marker.categoryKey))
  );
  return buildCategoryRoute(
    cats,
    curRoute.title,
    curRoute.subtitle,
    data,
    nextState,
    startPt,
    curRoute.requirementIds,
    mode
  );
}

function celebrate(): void {
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) return;
  confetti({
    particleCount: 70,
    spread: 65,
    origin: { y: 0.72 },
    colors: ['#ff3b9a', '#00d4ff', '#ffd166', '#2ee59d'],
  });
}

export function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [mapData, setMapData] = useState<LoadedMapData | null>(null);
  const [activeRoute, setActiveRoute] = useState<ActiveRoute | null>(null);
  const [currentTab, setCurrentTab] = useState<SidebarTab>('route');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [loadingText, setLoadingText] = useState<string | null>(
    'Loading Leonida map data...'
  );
  const [dataError, setDataError] = useState<string | null>(null);

  const [storageOpen, setStorageOpen] = useState(false);
  const [storageInitialTab, setStorageInitialTab] = useState<'sync' | 'backup'>('sync');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncRole, setSyncRole] = useState<SyncRole | null>(null);
  const [syncMode, setSyncMode] = useState<P2PSyncMode>('merge');
  const [syncPeerCount, setSyncPeerCount] = useState(0);
  const [syncQrDataUrl, setSyncQrDataUrl] = useState<string | null>(null);
  const [syncUrl, setSyncUrl] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [pickingStart, setPickingStart] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(() => {
    try {
      return !window.localStorage.getItem('a_long_road_onboarded_v1');
    } catch {
      return false;
    }
  });
  const [mapHintDismissed, setMapHintDismissed] = useState<boolean>(() => {
    try {
      return Boolean(window.localStorage.getItem('a_long_road_hint_dismissed_v1'));
    } catch {
      return false;
    }
  });
  const [lightbox, setLightbox] = useState<{
    open: boolean;
    url: string;
    caption: string;
  }>({ open: false, url: '', caption: '' });
  const [contextPoint, setContextPoint] = useState<{
    x: number;
    y: number;
    lng: number;
    lat: number;
    clientX: number;
    clientY: number;
  } | null>(null);
  const [pinDialogCoords, setPinDialogCoords] = useState<{
    x: number;
    y: number;
    lng: number;
    lat: number;
  } | null>(null);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapCtrlRef = useRef<MapController | null>(null);
  const prevTotalPctRef = useRef(0);
  const prevStateRef = useRef<AppState>(state);
  const syncSessionRef = useRef<P2PSyncSession | null>(null);
  const syncEpochRef = useRef(0);
  const pendingP2PJoinRef = useRef<{ roomId: string; password: string } | null>(
    null
  );
  const consumedSnapPayloadsRef = useRef<Set<string>>(new Set());
  const syncModeRef = useRef<P2PSyncMode>(syncMode);
  syncModeRef.current = syncMode;
  const syncRoleRef = useRef<SyncRole | null>(syncRole);
  syncRoleRef.current = syncRole;
  const syncPeerCountRef = useRef(syncPeerCount);
  syncPeerCountRef.current = syncPeerCount;

  // Refs for latest state/callbacks used inside MapController event listeners
  const stateRef = useRef(state);
  stateRef.current = state;
  const mapDataRef = useRef(mapData);
  mapDataRef.current = mapData;
  const activeRouteRef = useRef(activeRoute);
  activeRouteRef.current = activeRoute;

  const toggleMarkerState = useCallback(
    (prevState: AppState, marker: GameMarker, forceComplete?: boolean): AppState => {
      const data = mapDataRef.current;
      const currentlyDone = isMarkerCompleted(prevState, marker, data);
      const nextDone = forceComplete !== undefined ? forceComplete : !currentlyDone;
      const nextCompleted = { ...prevState.completedMarkers };

      if (marker.uniqueTitle && data) {
        const cat = data.categoriesByKey.get('native_reading_collectibles');
        if (cat) {
          for (const m of cat.markers) {
            if (m.uniqueTitle === marker.uniqueTitle) {
              if (nextDone) nextCompleted[m.id] = true;
              else delete nextCompleted[m.id];
            }
          }
        }
      }

      if (nextDone) nextCompleted[marker.id] = true;
      else delete nextCompleted[marker.id];

      const nextSub = { ...prevState.completedSubItems };
      if (marker.subItems && marker.subItems.length > 0) {
        for (const item of marker.subItems) {
          if (nextDone) nextSub[item.key] = true;
          else delete nextSub[item.key];
        }
      }

      let nextTrophies = prevState.completedTrophies;
      if (marker.categoryKey === ACHIEVEMENT_CATEGORY_KEY) {
        nextTrophies = { ...prevState.completedTrophies };
        if (nextDone) nextTrophies[marker.key] = true;
        else delete nextTrophies[marker.key];
      }

      return {
        ...prevState,
        completedMarkers: nextCompleted,
        completedSubItems: nextSub,
        completedTrophies: nextTrophies,
      };
    },
    []
  );

  const getStartPoint = useCallback(
    (override?: { x: number; y: number; label?: string } | null) => {
      if (override) return override;
      const cs = stateRef.current.settings.customStart;
      if (cs) return { x: cs.x, y: cs.y, label: 'Custom Start' };
      return null;
    },
    []
  );

  const activateRoute = useCallback(
    (route: ActiveRoute | null, emptyMsg?: string) => {
      mapCtrlRef.current?.closePopup();
      if (!route || route.stops.length === 0) {
        setActiveRoute(null);
        if (emptyMsg) toast.info(emptyMsg);
        return;
      }

      setActiveRoute(route);
      setState((prev) => {
        const nextVis = { ...prev.visibleCategories };
        for (const s of route.stops) {
          nextVis[s.marker.categoryKey] = true;
        }
        return { ...prev, visibleCategories: nextVis };
      });

      if (typeof window !== 'undefined' && window.innerWidth <= 760) {
        setSidebarCollapsed(true);
      }

      mapCtrlRef.current?.fitRouteBounds(route);
      if (stateRef.current.settings.autoAdvanceCamera && route.stops[route.currentIndex]) {
        const stopMarker = route.stops[route.currentIndex].marker;
        window.setTimeout(() => {
          if (activeRouteRef.current?.id === route.id) {
            mapCtrlRef.current?.flyToMarker(stopMarker, 13);
          }
        }, 650);
      }
    },
    []
  );

  const handleWelcomeOpenChange = useCallback((open: boolean) => {
    setWelcomeOpen(open);
    if (!open) {
      try {
        window.localStorage.setItem('a_long_road_onboarded_v1', '1');
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const dismissMapHint = useCallback(() => {
    setMapHintDismissed(true);
    try {
      window.localStorage.setItem('a_long_road_hint_dismissed_v1', '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const beginPickStart = useCallback(() => {
    mapCtrlRef.current?.closePopup();
    setContextPoint(null);
    setPickingStart(true);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarCollapsed(true);
    }
  }, []);

  const applyCustomStartAndRecalculate = useCallback(
    (nextCustomStart: AppState['settings']['customStart']) => {
      setPickingStart(false);
      const nextState: AppState = {
        ...stateRef.current,
        settings: { ...stateRef.current.settings, customStart: nextCustomStart },
      };
      setState(nextState);

      const curRoute = activeRouteRef.current;
      const data = mapDataRef.current;
      if (curRoute && data) {
        if (curRoute.ordered) {
          toast.info(
            'Start point saved! (Strict-order Easter egg guides keep their puzzle sequence.)'
          );
          return;
        }

        const startPt = nextCustomStart
          ? { x: nextCustomStart.x, y: nextCustomStart.y, label: 'Custom Start' }
          : null;
        const rebuilt = rebuildNonOrderedRoute(curRoute, data, nextState, startPt);

        activateRoute(rebuilt);
        toast.success(
          nextCustomStart
            ? 'Route updated from your new start point!'
            : 'Route reset to automatic start!'
        );
        return;
      }

      toast.success(
        nextCustomStart
          ? 'Start point set — routes you start will begin here.'
          : 'Custom start point cleared.'
      );
    },
    [activateRoute]
  );

  const handleChangeTravelMode = useCallback(
    (nextMode: TravelMode) => {
      const nextState: AppState = {
        ...stateRef.current,
        settings: { ...stateRef.current.settings, travelMode: nextMode },
      };
      setState(nextState);

      const curRoute = activeRouteRef.current;
      const data = mapDataRef.current;
      if (curRoute && !curRoute.ordered && data) {
        const curStop =
          curRoute.currentIndex > 0 ? curRoute.stops[curRoute.currentIndex] : null;
        const startPt = curStop
          ? {
              x: curStop.marker.x,
              y: curStop.marker.y,
              label: curStop.marker.name,
            }
          : nextState.settings.customStart
            ? {
                x: nextState.settings.customStart.x,
                y: nextState.settings.customStart.y,
                label: 'Custom Start',
              }
            : null;
        const rebuilt = rebuildNonOrderedRoute(curRoute, data, nextState, startPt);
        activateRoute(rebuilt);
        if (rebuilt) {
          const label =
            rebuilt.resolvedVehicle === 'boat'
              ? 'Boat'
              : rebuilt.resolvedVehicle === 'heli'
                ? 'Heli'
                : 'Car';
          toast.info(
            nextMode === 'auto'
              ? `Route updated: Auto (${label})`
              : `Route updated for ${label}`
          );
        }
      }
    },
    [activateRoute]
  );

  const mapCallbacksRef = useRef<MapCallbacks>(null!);
  mapCallbacksRef.current = {
    onToggleMarkerComplete: (marker) => {
      setState((prev) => toggleMarkerState(prev, marker));
    },
    onToggleSubItemComplete: (marker, subItemKey) => {
      setState((prev) => {
        const nextCompleted = { ...prev.completedMarkers };
        const nextSub = { ...prev.completedSubItems };
        const wasParentDone = Boolean(prev.completedMarkers[marker.id]);
        const missionItems = getMarkerMissionSubItems(marker);

        if (wasParentDone && marker.subItems) {
          for (const item of marker.subItems) {
            nextSub[item.key] = true;
          }
        }

        if (nextSub[subItemKey]) {
          delete nextSub[subItemKey];
        } else {
          nextSub[subItemKey] = true;
        }

        if (
          missionItems.length > 0 &&
          missionItems.every((s) => Boolean(nextSub[s.key]))
        ) {
          nextCompleted[marker.id] = true;
        } else {
          delete nextCompleted[marker.id];
        }

        return {
          ...prev,
          completedMarkers: nextCompleted,
          completedSubItems: nextSub,
        };
      });
    },
    onToggleVaultComplete: (marker) => {
      setState((prev) => {
        const nextVaults = { ...prev.completedVaults };
        const nextMarkers = { ...prev.completedMarkers };
        if (nextVaults[marker.id]) {
          delete nextVaults[marker.id];
        } else {
          nextVaults[marker.id] = true;
          nextMarkers[marker.id] = true;
        }
        return {
          ...prev,
          completedVaults: nextVaults,
          completedMarkers: nextMarkers,
        };
      });
    },
    onToggleMeditationPartner: (marker) => {
      setState((prev) => {
        const nextPartner = { ...prev.completedMeditationsPartner };
        const nextMarkers = { ...prev.completedMarkers };
        if (nextPartner[marker.id]) {
          delete nextPartner[marker.id];
        } else {
          nextPartner[marker.id] = true;
          nextMarkers[marker.id] = true;
        }
        return {
          ...prev,
          completedMeditationsPartner: nextPartner,
          completedMarkers: nextMarkers,
        };
      });
    },
    onStartRouteFromMarker: (marker) => {
      const data = mapDataRef.current;
      if (!data) return;

      const orderedSecret = findOrderedSecretByCategory(marker.categoryKey);
      if (orderedSecret) {
        const route = buildOrderedRoute(
          orderedSecret.categoryKeys,
          orderedSecret.title,
          orderedSecret.subtitle,
          data,
          stateRef.current,
          orderedSecret.orderedMarkerKeys,
          marker.id
        );
        activateRoute(route);
        toast.info('Opened strict ordered guide (sequence preserved).');
        return;
      }

      const nextCustomStart = {
        x: marker.x,
        y: marker.y,
        lng: marker.lng,
        lat: marker.lat,
      };
      const nextState: AppState = {
        ...stateRef.current,
        settings: { ...stateRef.current.settings, customStart: nextCustomStart },
      };
      setState(nextState);

      const start = { x: marker.x, y: marker.y, label: marker.name };
      const curRoute = activeRouteRef.current;
      if (curRoute && !curRoute.ordered && curRoute.requirementIds.length > 0) {
        const rebuilt = rebuildNonOrderedRoute(
          curRoute,
          data,
          nextState,
          start
        );
        activateRoute(rebuilt);
        return;
      }

      let reqId: string | undefined;
      for (const [id, def] of CHECKLIST_REQUIREMENTS_MAP.entries()) {
        if (def.categoryKeys.includes(marker.categoryKey)) {
          reqId = id;
          break;
        }
      }
      if (reqId) {
        const def = CHECKLIST_REQUIREMENTS_MAP.get(reqId)!;
        const route = buildRequirementRoute(
          [reqId],
          def.title,
          def.tip,
          data,
          nextState,
          start,
          nextState.settings.travelMode
        );
        activateRoute(route);
      } else {
        const route = buildCategoryRoute(
          [marker.categoryKey],
          data.categoriesByKey.get(marker.categoryKey)?.name || marker.categoryKey,
          'Shortest path from selected marker',
          data,
          nextState,
          start,
          [],
          nextState.settings.travelMode
        );
        activateRoute(route);
      }
    },
    onSelectRouteStop: (index) => {
      setActiveRoute((prev) => {
        if (!prev || index < 0 || index >= prev.stops.length) return prev;
        return { ...prev, currentIndex: index };
      });
    },
    onDeleteCustomPin: (pinId) => {
      setState((prev) => ({
        ...prev,
        customPins: prev.customPins.filter((p) => p.id !== pinId),
      }));
    },
    onOpenScreenshot: (url, caption) => {
      setLightbox({ open: true, url, caption });
    },
    onMapContextMenu: (info) => {
      setContextPoint(info);
    },
    onMapPickStart: (info) => {
      applyCustomStartAndRecalculate(info);
    },
    onMapClickBlank: () => {
      setContextPoint(null);
    },
  };

  // Mount MapLibre MapController once
  useEffect(() => {
    if (!mapContainerRef.current) return;
    const ctrl = new MapController(
      mapContainerRef.current,
      stateRef.current.settings.mapStyle,
      {
        onToggleMarkerComplete: (m) =>
          mapCallbacksRef.current.onToggleMarkerComplete(m),
        onToggleSubItemComplete: (m, subKey) =>
          mapCallbacksRef.current.onToggleSubItemComplete(m, subKey),
        onToggleVaultComplete: (m) =>
          mapCallbacksRef.current.onToggleVaultComplete(m),
        onToggleMeditationPartner: (m) =>
          mapCallbacksRef.current.onToggleMeditationPartner(m),
        onStartRouteFromMarker: (m) =>
          mapCallbacksRef.current.onStartRouteFromMarker(m),
        onSelectRouteStop: (i) => mapCallbacksRef.current.onSelectRouteStop(i),
        onDeleteCustomPin: (id) =>
          mapCallbacksRef.current.onDeleteCustomPin(id),
        onOpenScreenshot: (u, c) =>
          mapCallbacksRef.current.onOpenScreenshot(u, c),
        onMapContextMenu: (info) =>
          mapCallbacksRef.current.onMapContextMenu(info),
        onMapPickStart: (info) =>
          mapCallbacksRef.current.onMapPickStart(info),
        onMapClickBlank: () => mapCallbacksRef.current.onMapClickBlank(),
      }
    );
    mapCtrlRef.current = ctrl;
    return () => {
      ctrl.destroy();
      mapCtrlRef.current = null;
    };
  }, []);

  // Bootstrap datasets
  const bootstrapData = useCallback(async () => {
    setDataError(null);
    setLoadingText('Loading Leonida map data...');
    try {
      const loaded = await loadCoreMapData((done, total) => {
        setLoadingText(`Loading Leonida datasets (${done}/${total})...`);
      });
      setMapData(loaded);
      setLoadingText(null);
      mapCtrlRef.current?.syncDistricts(
        loaded.districts,
        stateRef.current.settings.showDistricts
      );
    } catch (err) {
      console.error('Failed to load map datasets:', err);
      setLoadingText(null);
      setDataError('Could not load GTAVIMap datasets. Check connection and retry.');
    }
  }, []);

  const stopSyncSession = useCallback(async () => {
    syncEpochRef.current += 1;
    pendingP2PJoinRef.current = null;
    const prev = syncSessionRef.current;
    syncSessionRef.current = null;
    setSyncStatus('idle');
    setSyncRole(null);
    setSyncPeerCount(0);
    setSyncQrDataUrl(null);
    setSyncUrl(null);
    setSyncError(null);
    if (prev) {
      await prev.leave();
    }
  }, []);

  const startHostSyncSession = useCallback(async (modeOverride?: P2PSyncMode) => {
    const mode = modeOverride ?? syncModeRef.current;
    const epoch = ++syncEpochRef.current;
    pendingP2PJoinRef.current = null;
    const prev = syncSessionRef.current;
    syncSessionRef.current = null;
    if (prev) await prev.leave();
    if (syncEpochRef.current !== epoch) return;

    const { roomId, password } = generateSyncCredentials();
    setSyncMode(mode);
    setSyncRole('host');
    setSyncStatus('starting');
    setSyncPeerCount(0);
    setSyncError(null);
    setSyncQrDataUrl(null);

    try {
      const session = await createP2PSyncSession({
        role: 'host',
        roomId,
        password,
        initialHostSyncMode: mode,
        getState: () => stateRef.current,
        onStatusChange: (status, peerCount, error) => {
          if (syncEpochRef.current !== epoch) return;
          setSyncStatus(status);
          setSyncPeerCount(peerCount);
          setSyncError(error ?? null);
        },
        onStateMerged: (nextState, reason) => {
          if (syncEpochRef.current !== epoch) return;
          saveStateImmediate(nextState);
          prevStateRef.current = nextState;
          setState(nextState);
          setLastSyncedAt(Date.now());
          if (reason === 'merge') {
            toast.success('Synced & merged with other device!');
          } else if (reason === 'send') {
            toast.success('Sent progress to other device!');
          } else if (reason === 'pull') {
            toast.success('Pulled progress from other device!');
          }
        },
      });
      if (syncEpochRef.current !== epoch) {
        await session.leave();
        return;
      }
      syncSessionRef.current = session;
      setSyncUrl(session.syncUrl);

      const qr = await generateQrDataUrl(session.syncUrl);
      if (syncEpochRef.current !== epoch) return;
      setSyncQrDataUrl(qr);
    } catch (err) {
      if (syncEpochRef.current !== epoch) return;
      setSyncStatus('error');
      setSyncError(
        err instanceof Error ? err.message : 'Failed to start QR sync session.'
      );
    }
  }, []);

  const joinGuestSyncSession = useCallback(
    async (roomId: string, password: string) => {
      const epoch = ++syncEpochRef.current;
      const prev = syncSessionRef.current;
      syncSessionRef.current = null;
      if (prev) await prev.leave();
      if (syncEpochRef.current !== epoch) return;

      setSyncRole('guest');
      setSyncStatus('connecting');
      setSyncPeerCount(0);
      setSyncError(null);
      setSyncQrDataUrl(null);
      setSyncUrl(null);

      try {
        const session = await createP2PSyncSession({
          role: 'guest',
          roomId,
          password,
          getState: () => stateRef.current,
          onStatusChange: (status, peerCount, error) => {
            if (syncEpochRef.current !== epoch) return;
            setSyncStatus(status);
            setSyncPeerCount(peerCount);
            setSyncError(error ?? null);
          },
          onStateMerged: (nextState, reason) => {
            if (syncEpochRef.current !== epoch) return;
            saveStateImmediate(nextState);
            prevStateRef.current = nextState;
            setState(nextState);
            setLastSyncedAt(Date.now());
            if (reason === 'merge') {
              toast.success('Synced & merged with other device!');
            } else if (reason === 'send') {
              toast.success('Synced progress from host device!');
            } else if (reason === 'pull') {
              toast.success('Sent progress to host device!');
            }
          },
        });
        if (syncEpochRef.current !== epoch) {
          await session.leave();
          return;
        }
        syncSessionRef.current = session;
        setSyncUrl(session.syncUrl);
      } catch (err) {
        if (syncEpochRef.current !== epoch) return;
        setSyncStatus('error');
        setSyncError(
          err instanceof Error
            ? err.message
            : 'Failed to join QR sync session.'
        );
      }
    },
    []
  );

  const handleChangeSyncMode = useCallback((mode: P2PSyncMode) => {
    setSyncMode(mode);
    syncSessionRef.current?.setHostSyncMode(mode);
  }, []);

  // Push local progress changes to connected P2P peers
  useEffect(() => {
    const prev = prevStateRef.current;
    prevStateRef.current = state;
    if (syncPeerCount > 0 && syncSessionRef.current) {
      syncSessionRef.current.pushLocalState(state, prev);
    }
  }, [state, syncPeerCount]);

  // Handle incoming #sync-p2p=... or #sync-snap=... URL fragments (StrictMode-safe)
  useEffect(() => {
    const handleSyncHash = async () => {
      const parsed = parseSyncHash(window.location.hash);
      if (parsed) {
        // Clear secret/data fragment immediately from address bar & history
        window.history.replaceState(
          null,
          '',
          window.location.pathname + window.location.search
        );

        if (parsed.kind === 'p2p') {
          pendingP2PJoinRef.current = {
            roomId: parsed.roomId,
            password: parsed.password,
          };
        } else if (parsed.kind === 'snapshot') {
          if (consumedSnapPayloadsRef.current.has(parsed.payload)) return;
          consumedSnapPayloadsRef.current.add(parsed.payload);
          try {
            const incoming = await decodeSnapshotPayload(parsed.payload);
            const merged = mergeAppStates(stateRef.current, incoming);
            saveStateImmediate(merged);
            prevStateRef.current = merged;
            setState(merged);
            setLastSyncedAt(Date.now());
            toast.success('Merged progress from sync link!');
          } catch (err) {
            toast.error(
              err instanceof Error
                ? err.message
                : 'Could not import snapshot sync link.'
            );
          }
          return;
        }
      }

      const pending = pendingP2PJoinRef.current;
      if (pending) {
        setStorageInitialTab('sync');
        setStorageOpen(true);
        await joinGuestSyncSession(pending.roomId, pending.password);
      }
    };

    void handleSyncHash();
    const onHashChange = () => {
      void handleSyncHash();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [joinGuestSyncSession]);

  // Clean up active WebRTC sync session on unmount
  useEffect(() => {
    return () => {
      syncEpochRef.current += 1;
      void syncSessionRef.current?.leave();
      syncSessionRef.current = null;
    };
  }, []);

  useEffect(() => {
    bootstrapData();
  }, [bootstrapData]);

  // Persist state and sync MapLibre layers whenever state/data/route change
  useEffect(() => {
    saveStateDebounced(state);
    const ctrl = mapCtrlRef.current;
    if (ctrl) {
      if (mapData) {
        ctrl.syncMarkers(mapData, state, activeRoute);
      }
      ctrl.syncRoute(activeRoute);
      ctrl.syncCustomPins(state.customPins);
      ctrl.syncStartPoint(state.settings.customStart);
    }

    const snap = computeProgress(state, mapData);
    if (prevTotalPctRef.current < 100 && snap.totalPercent >= 100) {
      celebrate();
      toast.success('100.0% Complete — "A Long Road" Unlocked!');
    }
    prevTotalPctRef.current = snap.totalPercent;
  }, [state, mapData, activeRoute]);

  // Sync tileset style and district labels on settings change
  useEffect(() => {
    mapCtrlRef.current?.setStyle(state.settings.mapStyle);
  }, [state.settings.mapStyle]);

  useEffect(() => {
    const updatePadding = () => {
      const isDesktop = window.innerWidth >= 768;
      mapCtrlRef.current?.setLeftPadding(isDesktop && !sidebarCollapsed ? 390 : 0);
    };
    updatePadding();
    window.addEventListener('resize', updatePadding);
    return () => window.removeEventListener('resize', updatePadding);
  }, [sidebarCollapsed]);

  useEffect(() => {
    mapCtrlRef.current?.setPickStartMode(pickingStart);
  }, [pickingStart]);

  useEffect(() => {
    if (mapData) {
      mapCtrlRef.current?.syncDistricts(
        mapData.districts,
        state.settings.showDistricts
      );
    }
  }, [mapData, state.settings.showDistricts]);

  // Close context menu on window click
  useEffect(() => {
    if (!contextPoint) return;
    const onWinClick = (e: MouseEvent) => {
      const menuEl = document.getElementById('map-context-menu');
      if (menuEl && !menuEl.contains(e.target as Node)) {
        setContextPoint(null);
      }
    };
    window.addEventListener('click', onWinClick);
    return () => window.removeEventListener('click', onWinClick);
  }, [contextPoint]);

  const handleStartStepRoute = useCallback(
    (step: GuideStepDef) => {
      if (!mapData) return;
      const start = getStartPoint();

      if (step.routeKind === 'regional_sweep' && step.zoneId) {
        const route = buildRegionalCombinedRoute(
          step.zoneId,
          mapData,
          state,
          start,
          state.settings.travelMode
        );
        activateRoute(
          route,
          'All optimal collectibles in this region are already completed!'
        );
        return;
      }

      if (step.routeKind === 'categories' && step.categoryKeys?.length) {
        const route = buildCategoryRoute(
          step.categoryKeys,
          step.title,
          step.subtitle,
          mapData,
          state,
          start,
          step.requirementIds,
          state.settings.travelMode
        );
        activateRoute(
          route,
          'All markers for this step are already completed!'
        );
        return;
      }

      if (step.requirementIds.length > 0) {
        const route = buildRequirementRoute(
          step.requirementIds,
          step.title,
          step.subtitle,
          mapData,
          state,
          start,
          state.settings.travelMode
        );
        activateRoute(route, 'This requirement is already complete!');
      }
    },
    [mapData, state, getStartPoint, activateRoute]
  );

  const handleFilterStepMap = useCallback((step: GuideStepDef) => {
    const keys = new Set<string>(step.categoryKeys || []);
    for (const rid of step.requirementIds) {
      const def = CHECKLIST_REQUIREMENTS_MAP.get(rid);
      def?.categoryKeys.forEach((k) => keys.add(k));
      def?.focusCategoryKeys?.forEach((k) => keys.add(k));
    }
    if (keys.size > 0) {
      const nextVis: Record<string, true> = {};
      keys.forEach((k) => {
        nextVis[k] = true;
      });
      setState((prev) => ({ ...prev, visibleCategories: nextVis }));
      toast.info(`Showing ${keys.size} category layer(s) on map`);
    }
  }, []);

  const handleStartSecretRoute = useCallback(
    (def: SecretRouteDef) => {
      if (!mapData) return;
      const route = def.ordered
        ? buildOrderedRoute(
            def.categoryKeys,
            def.title,
            def.subtitle,
            mapData,
            state,
            def.orderedMarkerKeys
          )
        : buildCategoryRoute(
            def.categoryKeys,
            def.title,
            def.subtitle,
            mapData,
            state,
            getStartPoint(),
            [],
            state.settings.travelMode
          );
      activateRoute(route, `All stops for "${def.title}" are already completed!`);
    },
    [mapData, state, getStartPoint, activateRoute]
  );

  const handleHudPrev = useCallback(() => {
    mapCtrlRef.current?.closePopup();
    setActiveRoute((prev) => {
      if (!prev || prev.currentIndex <= 0) return prev;
      const nextIdx = prev.currentIndex - 1;
      if (stateRef.current.settings.autoAdvanceCamera) {
        mapCtrlRef.current?.flyToMarker(prev.stops[nextIdx].marker, 13);
      }
      return { ...prev, currentIndex: nextIdx };
    });
  }, []);

  const handleHudCompleteAndNext = useCallback(() => {
    mapCtrlRef.current?.closePopup();
    const cur = activeRouteRef.current;
    if (!cur) return;
    const currStop = cur.stops[cur.currentIndex];
    if (currStop) {
      setState((prev) => {
        if (currStop.linkedReqId === 'vaults_hit') {
          return {
            ...prev,
            completedVaults: { ...prev.completedVaults, [currStop.markerId]: true },
            completedMarkers: {
              ...prev.completedMarkers,
              [currStop.markerId]: true,
            },
          };
        }
        return toggleMarkerState(prev, currStop.marker, true);
      });
    }

    if (cur.currentIndex < cur.stops.length - 1) {
      const nextIdx = cur.currentIndex + 1;
      setActiveRoute((prev) =>
        prev ? { ...prev, currentIndex: nextIdx } : null
      );
      if (stateRef.current.settings.autoAdvanceCamera) {
        mapCtrlRef.current?.flyToMarker(cur.stops[nextIdx].marker, 13);
      }
    } else {
      const finishedTitle = cur.title;
      setActiveRoute(null);
      celebrate();
      toast.success(`Route complete: ${finishedTitle}!`);
    }
  }, [toggleMarkerState]);

  const handleHudSkipNext = useCallback(() => {
    mapCtrlRef.current?.closePopup();
    setActiveRoute((prev) => {
      if (!prev || prev.currentIndex >= prev.stops.length - 1) return prev;
      const nextIdx = prev.currentIndex + 1;
      if (stateRef.current.settings.autoAdvanceCamera) {
        mapCtrlRef.current?.flyToMarker(prev.stops[nextIdx].marker, 13);
      }
      return { ...prev, currentIndex: nextIdx };
    });
  }, []);

  // Global keyboard shortcuts (Ctrl+K, Escape, Space, Arrows)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && pickingStart) {
        e.preventDefault();
        setPickingStart(false);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdkOpen((v) => !v);
        return;
      }

      if (storageOpen || aboutOpen || cmdkOpen || welcomeOpen || lightbox.open || pinDialogCoords) {
        return;
      }

      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!activeRouteRef.current) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleHudCompleteAndNext();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleHudSkipNext();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleHudPrev();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    pickingStart,
    storageOpen,
    aboutOpen,
    cmdkOpen,
    welcomeOpen,
    lightbox.open,
    pinDialogCoords,
    handleHudCompleteAndNext,
    handleHudSkipNext,
    handleHudPrev,
  ]);

  const handleImportJson = (
    rawText: string,
    mode: 'replace' | 'merge'
  ): string => {
    const { state: parsedState } = parseBackupJson(rawText);
    const nextState =
      mode === 'merge' ? mergeAppStates(state, parsedState) : parsedState;
    setState(nextState);
    setActiveRoute(null);
    saveStateImmediate(nextState);
    const stats = summarizeStateStorage(nextState);
    const snap = computeProgress(nextState, mapData);
    const verb = mode === 'merge' ? 'Merged' : 'Restored';
    return `${verb} backup: ${stats.missionsCount} missions, ${stats.markersCount} markers, ${stats.pinsCount} pins (${snap.totalPercent.toFixed(1)}% total).`;
  };

  const handleResetProgress = (): boolean => {
    if (
      !window.confirm('Reset all 100% completion progress, missions, and pins?')
    ) {
      return false;
    }
    const fresh = createDefaultState();
    setState(fresh);
    setActiveRoute(null);
    saveStateImmediate(fresh);
    toast.info('All progress reset to 0%.');
    return true;
  };

  const handleShowAll100 = () => {
    const nextVis: Record<string, true> = {};
    for (const req of CHECKLIST_REQUIREMENTS_MAP.values()) {
      for (const k of req.categoryKeys) nextVis[k] = true;
      for (const k of req.focusCategoryKeys || []) nextVis[k] = true;
    }
    setState((prev) => ({ ...prev, visibleCategories: nextVis }));
  };

  const handleShowAllCategories = () => {
    if (!mapData) return;
    const nextVis: Record<string, true> = {};
    let count = 0;
    for (const cat of mapData.categories) {
      if (
        cat.isVehicleSpawn ||
        cat.isGtadbLandmark ||
        cat.groupKey.startsWith('native_vehicle_')
      ) {
        continue;
      }
      nextVis[cat.key] = true;
      count += 1;
    }
    setState((prev) => ({ ...prev, visibleCategories: nextVis }));
    toast.info(`Showing all ${count} core map categories`);
  };

  const handleToggleCategoryGroup = (catKeys: string[], enabled: boolean) => {
    setState((prev) => {
      const nextVis = { ...prev.visibleCategories };
      for (const key of catKeys) {
        if (enabled) nextVis[key] = true;
        else delete nextVis[key];
      }
      return { ...prev, visibleCategories: nextVis };
    });
  };

  const handleHideAll = () => {
    setState((prev) => ({ ...prev, visibleCategories: {} }));
  };

  const handleSelectMarker = (marker: GameMarker) => {
    setState((prev) => ({
      ...prev,
      visibleCategories: {
        ...prev.visibleCategories,
        [marker.categoryKey]: true,
      },
    }));
    window.setTimeout(() => {
      mapCtrlRef.current?.flyToMarker(marker, 14);
      mapCtrlRef.current?.openMarkerPopup(marker);
    }, 30);
  };

  const setMapStyle = (styleId: MapStyleId) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, mapStyle: styleId },
    }));
  };

  return (
    <div id="app" className="relative flex h-full w-full overflow-hidden">
      <Toaster theme="dark" position="top-center" richColors />

      <Sidebar
        state={state}
        data={mapData}
        activeRoute={activeRoute}
        currentTab={currentTab}
        collapsed={sidebarCollapsed}
        pickingStart={pickingStart}
        syncPeerCount={syncPeerCount}
        dataError={dataError}
        onRetryLoad={bootstrapData}
        onChangeTab={setCurrentTab}
        onToggleCollapsed={() => {
          setSidebarCollapsed((v) => !v);
        }}
        onStartPickStart={beginPickStart}
        onCancelPickStart={() => setPickingStart(false)}
        onOpenBackupModal={() => {
          setStorageInitialTab('sync');
          setStorageOpen(true);
        }}
        onOpenAboutModal={() => setAboutOpen(true)}
        onOpenCommandPalette={() => setCmdkOpen(true)}
        onStartStepRoute={handleStartStepRoute}
        onFilterStepMap={handleFilterStepMap}
        onStartRequirementRoute={(reqId) => {
          if (!mapData) return;
          const def = CHECKLIST_REQUIREMENTS_MAP.get(reqId);
          if (!def) return;
          const route = buildRequirementRoute(
            [reqId],
            def.title,
            def.tip,
            mapData,
            state,
            getStartPoint(),
            state.settings.travelMode
          );
          activateRoute(route, `${def.title} is already complete!`);
        }}
        onFocusCategoriesOnMap={(catKeys) => {
          const nextVis: Record<string, true> = {};
          for (const k of catKeys) nextVis[k] = true;
          setState((prev) => ({ ...prev, visibleCategories: nextVis }));
          toast.info(`Map filtered to ${catKeys.length} category layer(s)`);
        }}
        onToggleMission={(missionId) => {
          setState((prev) => {
            const next = { ...prev.completedMissions };
            if (next[missionId]) delete next[missionId];
            else next[missionId] = true;
            return { ...prev, completedMissions: next };
          });
        }}
        onToggleChapter={(chapter, markComplete) => {
          setState((prev) => {
            const next = { ...prev.completedMissions };
            for (const m of STORY_MISSIONS) {
              if (m.chapter === chapter) {
                if (markComplete) next[m.id] = true;
                else delete next[m.id];
              }
            }
            return { ...prev, completedMissions: next };
          });
        }}
        onToggleVideoGame={(vgId) => {
          setState((prev) => {
            const next = { ...prev.completedVideoGames };
            if (next[vgId]) delete next[vgId];
            else next[vgId] = true;
            return { ...prev, completedVideoGames: next };
          });
        }}
        onSetManualCount={(reqId, val) => {
          setState((prev) => ({
            ...prev,
            manualCounts: { ...prev.manualCounts, [reqId]: val },
          }));
        }}
        onToggleCategory={(catKey) => {
          setState((prev) => {
            const next = { ...prev.visibleCategories };
            if (next[catKey]) delete next[catKey];
            else next[catKey] = true;
            return { ...prev, visibleCategories: next };
          });
        }}
        onShowAll100Categories={handleShowAll100}
        onShowAllCategories={handleShowAllCategories}
        onToggleCategoryGroup={handleToggleCategoryGroup}
        onHideAllCategories={handleHideAll}
        onRouteVisibleMarkers={() => {
          if (!mapData) return;
          const keys = Object.keys(state.visibleCategories).filter(
            (k) => state.visibleCategories[k]
          );
          if (keys.length === 0) {
            toast.info('Toggle at least 1 category on first!');
            return;
          }
          const orderedSecret = findOrderedSecretByCategories(keys);
          if (orderedSecret) {
            handleStartSecretRoute(orderedSecret);
            return;
          }
          const route = buildCategoryRoute(
            keys,
            'Custom Visible Markers Route',
            `${keys.length} active map categories`,
            mapData,
            state,
            getStartPoint(),
            [],
            state.settings.travelMode
          );
          activateRoute(
            route,
            'No incomplete markers in the currently visible categories!'
          );
        }}
        onLoadVehicleSpawns={async () => {
          if (!mapData) return;
          setLoadingText('Loading 398 vehicle spawn categories...');
          const nextData = await loadDeferredVehicleSpawns(mapData);
          setMapData(nextData);
          setLoadingText(null);
          toast.success(
            `Loaded ${nextData.markers.length.toLocaleString()} map markers!`
          );
        }}
        onLoadGtadbLandmarks={async () => {
          if (!mapData) return;
          setLoadingText('Loading GTADB Landmarks (CC BY 4.0)...');
          try {
            const nextData = await loadDeferredGtadbLandmarks(mapData);
            const landmarkCount = nextData.categories
              .filter((c) => c.isGtadbLandmark)
              .reduce((sum, c) => sum + c.markers.length, 0);
            setMapData(nextData);
            toast.success(
              `Loaded ${landmarkCount.toLocaleString()} GTADB landmarks (CC BY 4.0)`
            );
          } catch (err) {
            console.error('Failed to load GTADB landmarks:', err);
            toast.error('Could not load GTADB Landmarks dataset.');
          } finally {
            setLoadingText(null);
          }
        }}
        onSelectMarkerFromSearch={handleSelectMarker}
        onToggleSetting={(key) => {
          setState((prev) => ({
            ...prev,
            settings: { ...prev.settings, [key]: !prev.settings[key] },
          }));
        }}
        onClearCustomStart={() => {
          applyCustomStartAndRecalculate(null);
        }}
        onDeletePin={(pinId) => {
          setState((prev) => ({
            ...prev,
            customPins: prev.customPins.filter((p) => p.id !== pinId),
          }));
        }}
        onFlyToPin={(pinId) => {
          const pin = state.customPins.find((p) => p.id === pinId);
          if (!pin) return;
          mapCtrlRef.current?.flyToMarker(
            {
              ...pin,
              id: pin.id,
              key: pin.id,
              categoryKey: 'custom',
              groupKey: 'custom',
              name: pin.title,
              description: pin.note,
              hint: '',
              icon: 'fallback_blip',
              color: null,
              scale: 1,
              collectible: false,
              z: 0,
              screenshotUrl: null,
              regionId: 'vice_city',
              regionName: 'Leonida',
              zoneId: 'vice_metro',
              zoneName: 'Vice City & Vice Beach',
              uniqueTitle: null,
            },
            14
          );
        }}
        onStartRegionalSweep={(zoneId: ZoneId) => {
          if (!mapData) return;
          const route = buildRegionalCombinedRoute(
            zoneId,
            mapData,
            state,
            getStartPoint(),
            state.settings.travelMode
          );
          activateRoute(
            route,
            'All optimal collectibles in this region are already completed!'
          );
        }}
        onStartSampleSecret={() => {
          const portal =
            SECRET_ROUTES.find((r) => r.id === 'secret_vice_city_portal') ||
            SECRET_ROUTES[0];
          if (portal) handleStartSecretRoute(portal);
        }}
        onStartSecretRoute={handleStartSecretRoute}
        onFilterSecretRoute={(def) => {
          const nextVis: Record<string, true> = {};
          for (const k of def.categoryKeys) nextVis[k] = true;
          setState((prev) => ({ ...prev, visibleCategories: nextVis }));
          toast.info(`Showing ${def.title} on map`);
        }}
        onToggleTrophy={(trophyId) => {
          const def = TROPHIES_BY_ID.get(trophyId);
          setState((prev) => {
            const nextTrophies = { ...prev.completedTrophies };
            const markerId = def?.mapLocation
              ? getTrophyMarkerId(trophyId)
              : null;
            const currentlyDone =
              Boolean(nextTrophies[trophyId]) ||
              Boolean(markerId && prev.completedMarkers[markerId]);
            const nextDone = !currentlyDone;
            if (nextDone) nextTrophies[trophyId] = true;
            else delete nextTrophies[trophyId];

            let nextMarkers = prev.completedMarkers;
            if (markerId) {
              nextMarkers = { ...prev.completedMarkers };
              if (nextDone) nextMarkers[markerId] = true;
              else delete nextMarkers[markerId];
            }

            return {
              ...prev,
              completedTrophies: nextTrophies,
              completedMarkers: nextMarkers,
            };
          });
        }}
        onLocateTrophyMarker={(trophyId) => {
          const marker = mapData?.markersById.get(getTrophyMarkerId(trophyId));
          if (!marker) {
            toast.info('Map data is still loading — try again in a moment.');
            return;
          }
          if (typeof window !== 'undefined' && window.innerWidth <= 760) {
            setSidebarCollapsed(true);
          }
          handleSelectMarker(marker);
        }}
        onShowTrophiesOnMap={() => {
          setState((prev) => ({
            ...prev,
            visibleCategories: { [ACHIEVEMENT_CATEGORY_KEY]: true },
          }));
          toast.info('Showing 8 Trophy & Achievement Spots on map');
        }}
        onRouteTrophyLocations={() => {
          if (!mapData) return;
          const route = buildCategoryRoute(
            [ACHIEVEMENT_CATEGORY_KEY],
            'Location Trophies & Achievements',
            'Fastest path across all 8 location-based trophy spots',
            mapData,
            state,
            getStartPoint(),
            [],
            state.settings.travelMode
          );
          activateRoute(
            route,
            'All 8 location-based trophies are already completed!'
          );
        }}
        onRouteTrophy={(trophyId) => {
          if (!mapData) return;
          const route = buildTrophyRoute(
            trophyId,
            mapData,
            state,
            getStartPoint(),
            state.settings.travelMode
          );
          activateRoute(
            route,
            'All required stops for this trophy are already completed!'
          );
        }}
        onFilterTrophyMap={(trophyId) => {
          const def = TROPHIES_BY_ID.get(trophyId);
          const { categoryKeys, note } = getTrophyFilterCategories(
            trophyId,
            state,
            mapData
          );
          if (categoryKeys.length === 0) return;
          const nextVis: Record<string, true> = {};
          for (const k of categoryKeys) nextVis[k] = true;
          setState((prev) => ({ ...prev, visibleCategories: nextVis }));
          toast.info(
            note
              ? `Showing ${note} for "${def?.name ?? 'trophy'}"`
              : `Showing map spots for "${def?.name ?? 'trophy'}"`
          );
        }}
        onChangeTravelMode={handleChangeTravelMode}
      />

      <main id="map-container" className="relative h-full w-full">
        <div ref={mapContainerRef} id="map" className="h-full w-full" />

        <div
          id="tileset-control"
          aria-label="Map layer switcher"
          className="absolute right-[52px] top-2.5 z-15 flex gap-0.5 rounded-lg border border-[#3a2d4f] bg-[#15101d]/90 p-0.5 backdrop-blur-md"
        >
          <button
            id="tileset-day-btn"
            type="button"
            onClick={() => setMapStyle('day')}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
              state.settings.mapStyle === 'day'
                ? 'bg-[#ff3b9a] text-white'
                : 'text-[#a89bc0] hover:text-white'
            }`}
          >
            <Sun className="h-3 w-3" /> Day
          </button>
          <button
            id="tileset-night-btn"
            type="button"
            onClick={() => setMapStyle('night')}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
              state.settings.mapStyle === 'night'
                ? 'bg-[#ff3b9a] text-white'
                : 'text-[#a89bc0] hover:text-white'
            }`}
          >
            <Moon className="h-3 w-3" /> Night
          </button>
        </div>

        {loadingText && (
          <div
            id="loading-pill"
            className={`absolute left-1/2 top-3.5 z-15 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#3a2d4f] bg-[#15101d]/92 px-3.5 py-1.5 text-xs shadow-lg transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              sidebarCollapsed
                ? 'md:-translate-x-1/2'
                : 'md:translate-x-[calc(-50%+195px)]'
            }`}
          >
            <span
              className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/25 border-t-[#ff3b9a]"
              aria-hidden="true"
            />
            <span>{loadingText}</span>
          </div>
        )}

        {pickingStart && (
          <div
            id="pick-start-banner"
            className={`absolute left-1/2 top-3.5 z-15 flex max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-2.5 rounded-full border border-[#00d4ff]/65 bg-[#121a2a]/95 px-3.5 py-1.5 text-xs font-medium text-[#e6f9ff] shadow-[0_8px_24px_rgba(0,0,0,0.6)] backdrop-blur-md transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              sidebarCollapsed
                ? 'md:-translate-x-1/2'
                : 'md:translate-x-[calc(-50%+195px)]'
            }`}
          >
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#00d4ff]" />
            <span className="truncate">
              Click anywhere on the map to set your route start point
            </span>
            <button
              type="button"
              id="pick-start-cancel-btn"
              onClick={() => setPickingStart(false)}
              className="shrink-0 cursor-pointer rounded-full border border-[#3a2d4f] bg-[#211732] px-2 py-0.5 text-[11px] font-semibold text-[#f3effa] hover:border-[#ff3b9a]"
            >
              Cancel
            </button>
          </div>
        )}

        {!activeRoute && !pickingStart && !mapHintDismissed && (
          <div
            id="map-tip-pill"
            className={`fixed bottom-3 left-1/2 z-14 flex max-w-[calc(100%-20px)] -translate-x-1/2 items-center gap-2 rounded-full border border-[#3a2d4f] bg-[#15101d]/92 px-3 py-1.5 text-[11.5px] text-[#c9bedd] shadow-lg backdrop-blur-md transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              sidebarCollapsed
                ? 'md:-translate-x-1/2'
                : 'md:translate-x-[calc(-50%+195px)]'
            }`}
          >
            <span className="truncate">
              Tip: Click <strong>Set Start</strong> or right-click the map to
              route from your spot •{' '}
              <kbd className="font-mono text-[10.5px] text-[#00d4ff]">
                Ctrl+K
              </kbd>{' '}
              to search
            </span>
            <button
              type="button"
              onClick={beginPickStart}
              className="shrink-0 cursor-pointer rounded-full border border-[#00d4ff]/45 bg-[#00d4ff]/15 px-2 py-0.5 text-[10.5px] font-semibold text-[#5ce1ff] hover:bg-[#00d4ff]/25"
            >
              Set Start
            </button>
            <button
              type="button"
              id="map-tip-dismiss"
              onClick={dismissMapHint}
              aria-label="Dismiss map tip"
              className="shrink-0 cursor-pointer text-[#a89bc0] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <StepHud
          route={activeRoute}
          state={state}
          data={mapData}
          sidebarCollapsed={sidebarCollapsed}
          pickingStart={pickingStart}
          hasCustomStart={Boolean(state.settings.customStart)}
          travelMode={state.settings.travelMode}
          onChangeTravelMode={handleChangeTravelMode}
          onTogglePickStart={() =>
            pickingStart ? setPickingStart(false) : beginPickStart()
          }
          onPrev={handleHudPrev}
          onCompleteAndNext={handleHudCompleteAndNext}
          onSkipNext={handleHudSkipNext}
          onCenterCurrent={() => {
            const s = activeRoute?.stops[activeRoute.currentIndex];
            if (s) mapCtrlRef.current?.flyToMarker(s.marker, 14);
          }}
          onFitAll={() => {
            if (activeRoute) mapCtrlRef.current?.fitRouteBounds(activeRoute);
          }}
          onExitRoute={() => {
            mapCtrlRef.current?.closePopup();
            setActiveRoute(null);
          }}
          onJumpToStop={(index) => {
            mapCtrlRef.current?.closePopup();
            setActiveRoute((prev) => {
              if (!prev || index < 0 || index >= prev.stops.length) return prev;
              mapCtrlRef.current?.flyToMarker(prev.stops[index].marker, 13.5);
              return { ...prev, currentIndex: index };
            });
          }}
          onOpenScreenshot={(url, caption) =>
            setLightbox({ open: true, url, caption })
          }
        />

        <MapContextMenu
          point={contextPoint}
          hasCustomStart={Boolean(state.settings.customStart)}
          onAddPin={() => {
            if (!contextPoint) return;
            setPinDialogCoords({
              x: contextPoint.x,
              y: contextPoint.y,
              lng: contextPoint.lng,
              lat: contextPoint.lat,
            });
            setContextPoint(null);
          }}
          onSetStart={() => {
            if (!contextPoint) return;
            applyCustomStartAndRecalculate({
              x: contextPoint.x,
              y: contextPoint.y,
              lng: contextPoint.lng,
              lat: contextPoint.lat,
            });
            setContextPoint(null);
          }}
          onClearStart={() => {
            applyCustomStartAndRecalculate(null);
            setContextPoint(null);
          }}
          onCopyCoords={() => {
            if (!contextPoint) return;
            const txt = `${contextPoint.x.toFixed(2)}, ${contextPoint.y.toFixed(2)}`;
            navigator.clipboard?.writeText(txt).catch(() => {});
            setContextPoint(null);
            toast.success(`Copied coords: ${txt}`);
          }}
        />
      </main>

      <StorageDialog
        open={storageOpen}
        initialTab={storageInitialTab}
        onOpenChange={(open) => {
          setStorageOpen(open);
          if (
            !open &&
            syncRoleRef.current === 'host' &&
            syncPeerCountRef.current === 0
          ) {
            void stopSyncSession();
          }
        }}
        state={state}
        mapData={mapData}
        onImportJson={handleImportJson}
        onResetProgress={handleResetProgress}
        syncStatus={syncStatus}
        syncRole={syncRole}
        syncMode={syncMode}
        syncPeerCount={syncPeerCount}
        syncQrDataUrl={syncQrDataUrl}
        syncUrl={syncUrl}
        syncError={syncError}
        lastSyncedAt={lastSyncedAt}
        onStartHostSync={() => void startHostSyncSession()}
        onNewHostQr={() => void startHostSyncSession(syncModeRef.current)}
        onChangeSyncMode={handleChangeSyncMode}
        onDisconnectSync={() => void stopSyncSession()}
      />

      <AboutDialog
        open={aboutOpen}
        onOpenChange={setAboutOpen}
        onReplayWelcome={() => handleWelcomeOpenChange(true)}
      />

      <WelcomeDialog
        open={welcomeOpen}
        hasData={Boolean(mapData)}
        onOpenChange={handleWelcomeOpenChange}
        onChooseTab={setCurrentTab}
        onStartSampleSweep={() => {
          if (!mapData) return;
          const route = buildRegionalCombinedRoute(
            'vice_metro',
            mapData,
            state,
            getStartPoint(),
            state.settings.travelMode
          );
          activateRoute(
            route,
            'All optimal collectibles in this region are already completed!'
          );
        }}
        onPickStartOnMap={beginPickStart}
      />

      <LightboxDialog
        open={lightbox.open}
        url={lightbox.url}
        caption={lightbox.caption}
        onOpenChange={(open) => setLightbox((prev) => ({ ...prev, open }))}
      />

      <AddPinDialog
        open={Boolean(pinDialogCoords)}
        coords={pinDialogCoords}
        onOpenChange={(open) => {
          if (!open) setPinDialogCoords(null);
        }}
        onSubmit={(title, note) => {
          if (!pinDialogCoords) return;
          setState((prev) => ({
            ...prev,
            customPins: [
              ...prev.customPins,
              {
                id: `pin_${Date.now()}`,
                title,
                note,
                x: pinDialogCoords.x,
                y: pinDialogCoords.y,
                lng: pinDialogCoords.lng,
                lat: pinDialogCoords.lat,
                createdAt: Date.now(),
              },
            ],
          }));
          toast.success(`Added pin "${title}"`);
        }}
      />

      <CommandPalette
        open={cmdkOpen}
        onOpenChange={setCmdkOpen}
        data={mapData}
        mapStyle={state.settings.mapStyle}
        onStartStepRoute={handleStartStepRoute}
        onStartSecretRoute={handleStartSecretRoute}
        onSelectMarker={handleSelectMarker}
        onToggleMapStyle={() =>
          setMapStyle(state.settings.mapStyle === 'day' ? 'night' : 'day')
        }
        onOpenBackup={() => {
          setStorageInitialTab('backup');
          setStorageOpen(true);
        }}
        onShowAll100={handleShowAll100}
        onHideAll={handleHideAll}
      />
    </div>
  );
}
