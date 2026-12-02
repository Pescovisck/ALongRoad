import 'maplibre-gl/dist/maplibre-gl.css';
import './styles/main.css';

import {
  CHECKLIST_REQUIREMENTS_MAP,
  STORY_MISSIONS,
} from './data/checklistData';
import {
  loadCoreMapData,
  loadDeferredVehicleSpawns,
} from './data/dataLoader';
import { MapController } from './map/MapController';
import {
  buildCategoryRoute,
  buildOrderedRoute,
  buildRegionalCombinedRoute,
  buildRequirementRoute,
} from './routing/routeOptimizer';
import {
  computeProgress,
  createDefaultState,
  isMarkerCompleted,
  loadState,
  mergeAppStates,
  parseBackupJson,
  saveStateDebounced,
  saveStateImmediate,
  serializeBackup,
  summarizeStateStorage,
} from './state/store';
import type {
  ActiveRoute,
  AppState,
  GameMarker,
  GuideStepDef,
  LoadedMapData,
  MapStyleId,
  ZoneId,
} from './types';
import { SidebarUI } from './ui/SidebarUI';
import { StepHudUI } from './ui/StepHudUI';

let state: AppState = loadState();
let mapData: LoadedMapData | null = null;
let activeRoute: ActiveRoute | null = null;

const appEl = document.getElementById('app')!;
const loadingPillEl = document.getElementById('loading-pill')!;
const loadingTextEl = document.getElementById('loading-pill-text')!;
const dataBannerEl = document.getElementById('data-status-banner')!;
const contextMenuEl = document.getElementById('map-context-menu')!;
const lightboxDialog = document.getElementById('lightbox-dialog') as HTMLDialogElement;
const lightboxImg = document.getElementById('lightbox-img') as HTMLImageElement;
const lightboxCaption = document.getElementById('lightbox-caption')!;
const aboutDialog = document.getElementById('about-dialog') as HTMLDialogElement;
const storageDialog = document.getElementById('storage-dialog') as HTMLDialogElement;
const storageStatsEl = document.getElementById('storage-stats')!;
const storageSizePillEl = document.getElementById('storage-size-pill');
const storageFeedbackEl = document.getElementById('storage-feedback')!;
const storagePasteInput = document.getElementById('storage-paste-input') as HTMLTextAreaElement;
const storageFileInput = document.getElementById('storage-file-input') as HTMLInputElement;
const storageDropzone = document.getElementById('storage-dropzone')!;

let pendingCtxPoint: { x: number; y: number; lng: number; lat: number } | null = null;

function renderStorageStats(): void {
  const stats = summarizeStateStorage(state);
  const snap = computeProgress(state, mapData);
  const kb = (stats.bytes / 1024).toFixed(1);
  if (storageSizePillEl) {
    storageSizePillEl.textContent = `Storage: ${kb} KB`;
  }
  storageStatsEl.innerHTML = `
    <div class="storage-stat-box">
      <span class="storage-stat-val">${snap.totalPercent.toFixed(1)}%</span>
      <span class="storage-stat-lbl">Completion</span>
    </div>
    <div class="storage-stat-box">
      <span class="storage-stat-val">${stats.missionsCount}</span>
      <span class="storage-stat-lbl">Missions</span>
    </div>
    <div class="storage-stat-box">
      <span class="storage-stat-val">${stats.markersCount}</span>
      <span class="storage-stat-lbl">Markers</span>
    </div>
    <div class="storage-stat-box">
      <span class="storage-stat-val">${stats.pinsCount}</span>
      <span class="storage-stat-lbl">Pins</span>
    </div>
  `;
}

function openStorageModal(): void {
  setStorageFeedback(null);
  renderStorageStats();
  storageDialog.showModal();
}

function setStorageFeedback(kind: 'success' | 'error' | null, msg = ''): void {
  if (!kind) {
    storageFeedbackEl.hidden = true;
    storageFeedbackEl.className = 'storage-feedback';
    storageFeedbackEl.textContent = '';
    return;
  }
  storageFeedbackEl.hidden = false;
  storageFeedbackEl.className = `storage-feedback ${kind === 'success' ? 'is-success' : 'is-error'}`;
  storageFeedbackEl.textContent = msg;
}

function downloadBackupFile(): void {
  const json = serializeBackup(state);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `gtavi-100-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function applyImportedJson(rawText: string, mode: 'replace' | 'merge'): string {
  const { state: parsedState } = parseBackupJson(rawText);
  state = mode === 'merge' ? mergeAppStates(state, parsedState) : parsedState;
  activeRoute = null;
  saveStateImmediate(state);
  if (mapData) {
    mapCtrl.syncDistricts(mapData.districts, state.settings.showDistricts);
  }
  mapCtrl.setStyle(state.settings.mapStyle);
  updateTilesetButtons(state.settings.mapStyle);
  syncAll();
  renderStorageStats();
  const stats = summarizeStateStorage(state);
  const snap = computeProgress(state, mapData);
  const verb = mode === 'merge' ? 'Merged' : 'Restored';
  return `${verb} backup: ${stats.missionsCount} missions, ${stats.markersCount} markers, ${stats.pinsCount} pins (${snap.totalPercent.toFixed(1)}% total).`;
}

function resetAllProgress(): boolean {
  if (!window.confirm('Reset all 100% completion progress, missions, and pins?')) {
    return false;
  }
  state = createDefaultState();
  activeRoute = null;
  saveStateImmediate(state);
  if (mapData) {
    mapCtrl.syncDistricts(mapData.districts, state.settings.showDistricts);
  }
  mapCtrl.setStyle(state.settings.mapStyle);
  updateTilesetButtons(state.settings.mapStyle);
  syncAll();
  renderStorageStats();
  return true;
}

function syncAll(): void {
  saveStateDebounced(state);
  if (mapData) {
    mapCtrl.syncMarkers(mapData, state, activeRoute);
  }
  mapCtrl.syncRoute(activeRoute);
  mapCtrl.syncCustomPins(state.customPins);
  mapCtrl.syncStartPoint(state.settings.customStart);
  sidebarUI.render(state, mapData, activeRoute);
  stepHudUI.render(activeRoute, state, mapData);
  if (storageDialog.open) {
    renderStorageStats();
  }
}

function getStartPoint(override?: { x: number; y: number; label?: string } | null) {
  if (override) return override;
  if (state.settings.customStart) {
    return {
      x: state.settings.customStart.x,
      y: state.settings.customStart.y,
      label: 'Custom Start',
    };
  }
  return null;
}

function activateRoute(route: ActiveRoute | null, emptyMsg?: string): void {
  mapCtrl.closePopup();
  if (!route || route.stops.length === 0) {
    activeRoute = null;
    if (emptyMsg) {
      showTransientNotice(emptyMsg);
    }
    syncAll();
    return;
  }
  activeRoute = route;
  // Ensure categories in route are visible on map
  for (const s of route.stops) {
    state.visibleCategories[s.marker.categoryKey] = true;
  }
  if (window.innerWidth <= 760 && !appEl.classList.contains('sidebar-collapsed')) {
    appEl.classList.add('sidebar-collapsed');
    document
      .getElementById('toggle-sidebar')
      ?.setAttribute('aria-expanded', 'false');
    window.setTimeout(() => mapCtrl.resize(), 240);
  }
  syncAll();
  mapCtrl.fitRouteBounds(route);
  if (state.settings.autoAdvanceCamera && route.stops[0]) {
    window.setTimeout(() => {
      if (activeRoute === route) {
        mapCtrl.flyToMarker(route.stops[0].marker, 13);
      }
    }, 650);
  }
}

function showTransientNotice(msg: string): void {
  loadingTextEl.textContent = msg;
  loadingPillEl.hidden = false;
  const spinner = loadingPillEl.querySelector<HTMLElement>('.spinner');
  if (spinner) spinner.style.display = 'none';
  window.setTimeout(() => {
    if (loadingTextEl.textContent === msg) {
      loadingPillEl.hidden = true;
      if (spinner) spinner.style.display = '';
    }
  }, 3200);
}

function toggleMarkerCompleted(marker: GameMarker, forceComplete?: boolean): void {
  const currentlyDone = isMarkerCompleted(state, marker, mapData);
  const nextDone = forceComplete !== undefined ? forceComplete : !currentlyDone;

  if (marker.uniqueTitle && mapData) {
    // Sync across duplicate copies of reading collectibles
    const cat = mapData.categoriesByKey.get('native_reading_collectibles');
    if (cat) {
      for (const m of cat.markers) {
        if (m.uniqueTitle === marker.uniqueTitle) {
          if (nextDone) state.completedMarkers[m.id] = true;
          else delete state.completedMarkers[m.id];
        }
      }
    }
  }

  if (nextDone) {
    state.completedMarkers[marker.id] = true;
  } else {
    delete state.completedMarkers[marker.id];
  }
}

function startRouteForStep(step: GuideStepDef, customStart?: { x: number; y: number; label?: string }): void {
  if (!mapData) return;
  const start = getStartPoint(customStart);

  if (step.routeKind === 'regional_sweep' && step.zoneId) {
    const route = buildRegionalCombinedRoute(step.zoneId, mapData, state, start);
    activateRoute(route, 'All optimal collectibles in this region are already completed!');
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
      step.requirementIds
    );
    activateRoute(route, 'All markers for this step are already completed!');
    return;
  }

  if (step.requirementIds.length > 0) {
    const route = buildRequirementRoute(
      step.requirementIds,
      step.title,
      step.subtitle,
      mapData,
      state,
      start
    );
    activateRoute(route, 'This requirement is already complete!');
  }
}

const mapCtrl = new MapController('map', state.settings.mapStyle, {
  onToggleMarkerComplete: (marker) => {
    toggleMarkerCompleted(marker);
    syncAll();
  },
  onToggleVaultComplete: (marker) => {
    if (state.completedVaults[marker.id]) {
      delete state.completedVaults[marker.id];
    } else {
      state.completedVaults[marker.id] = true;
      state.completedMarkers[marker.id] = true;
    }
    syncAll();
  },
  onToggleMeditationPartner: (marker) => {
    if (state.completedMeditationsPartner[marker.id]) {
      delete state.completedMeditationsPartner[marker.id];
    } else {
      state.completedMeditationsPartner[marker.id] = true;
      state.completedMarkers[marker.id] = true;
    }
    syncAll();
  },
  onStartRouteFromMarker: (marker) => {
    state.settings.customStart = {
      x: marker.x,
      y: marker.y,
      lng: marker.lng,
      lat: marker.lat,
    };
    const start = { x: marker.x, y: marker.y, label: marker.name };
    if (activeRoute && activeRoute.requirementIds.length > 0) {
      const rebuilt = buildRequirementRoute(
        activeRoute.requirementIds,
        activeRoute.title,
        activeRoute.subtitle,
        mapData!,
        state,
        start
      );
      activateRoute(rebuilt);
    } else {
      // Build a route for the marker's linked requirement or category
      let reqId: string | undefined;
      for (const [id, def] of CHECKLIST_REQUIREMENTS_MAP.entries()) {
        if (def.categoryKeys.includes(marker.categoryKey)) {
          reqId = id;
          break;
        }
      }
      if (reqId && mapData) {
        const def = CHECKLIST_REQUIREMENTS_MAP.get(reqId)!;
        const route = buildRequirementRoute(
          [reqId],
          def.title,
          def.tip,
          mapData,
          state,
          start
        );
        activateRoute(route);
      } else if (mapData) {
        const route = buildCategoryRoute(
          [marker.categoryKey],
          mapData.categoriesByKey.get(marker.categoryKey)?.name || marker.categoryKey,
          'Shortest path from selected marker',
          mapData,
          state,
          start
        );
        activateRoute(route);
      }
    }
  },
  onSelectRouteStop: (index) => {
    if (!activeRoute) return;
    if (index >= 0 && index < activeRoute.stops.length) {
      activeRoute.currentIndex = index;
      syncAll();
    }
  },
  onDeleteCustomPin: (pinId) => {
    state.customPins = state.customPins.filter((p) => p.id !== pinId);
    syncAll();
  },
  onOpenScreenshot: (url, caption) => {
    lightboxImg.src = url;
    lightboxCaption.textContent = caption;
    lightboxDialog.showModal();
  },
  onMapContextMenu: (info) => {
    pendingCtxPoint = { x: info.x, y: info.y, lng: info.lng, lat: info.lat };
    const clearBtn = document.getElementById('ctx-clear-start')!;
    clearBtn.hidden = !state.settings.customStart;
    contextMenuEl.style.left = `${Math.min(window.innerWidth - 200, info.clientX)}px`;
    contextMenuEl.style.top = `${Math.min(window.innerHeight - 150, info.clientY)}px`;
    contextMenuEl.hidden = false;
  },
  onMapClickBlank: () => {
    contextMenuEl.hidden = true;
  },
});

const sidebarUI = new SidebarUI('sidebar-content', {
  onStartStepRoute: (step) => startRouteForStep(step),
  onFilterStepMap: (step) => {
    if (!mapData) return;
    const keys = new Set<string>(step.categoryKeys || []);
    for (const rid of step.requirementIds) {
      const def = CHECKLIST_REQUIREMENTS_MAP.get(rid);
      def?.categoryKeys.forEach((k) => keys.add(k));
      def?.focusCategoryKeys?.forEach((k) => keys.add(k));
    }
    if (keys.size > 0) {
      state.visibleCategories = {};
      keys.forEach((k) => {
        state.visibleCategories[k] = true;
      });
      syncAll();
      showTransientNotice(`Showing ${keys.size} category layer(s) on map`);
    }
  },
  onStartRequirementRoute: (reqId) => {
    if (!mapData) return;
    const def = CHECKLIST_REQUIREMENTS_MAP.get(reqId);
    if (!def) return;
    const route = buildRequirementRoute(
      [reqId],
      def.title,
      def.tip,
      mapData,
      state,
      getStartPoint()
    );
    activateRoute(route, `${def.title} is already complete!`);
  },
  onFocusCategoriesOnMap: (catKeys) => {
    state.visibleCategories = {};
    for (const k of catKeys) state.visibleCategories[k] = true;
    syncAll();
    showTransientNotice(`Map filtered to ${catKeys.length} category layer(s)`);
  },
  onToggleMission: (missionId) => {
    if (state.completedMissions[missionId]) delete state.completedMissions[missionId];
    else state.completedMissions[missionId] = true;
    syncAll();
  },
  onToggleChapter: (chapter, markComplete) => {
    for (const m of STORY_MISSIONS) {
      if (m.chapter === chapter) {
        if (markComplete) state.completedMissions[m.id] = true;
        else delete state.completedMissions[m.id];
      }
    }
    syncAll();
  },
  onToggleVideoGame: (vgId) => {
    if (state.completedVideoGames[vgId]) delete state.completedVideoGames[vgId];
    else state.completedVideoGames[vgId] = true;
    syncAll();
  },
  onSetManualCount: (reqId, val) => {
    state.manualCounts[reqId] = val;
    syncAll();
  },
  onToggleCategory: (catKey) => {
    if (state.visibleCategories[catKey]) delete state.visibleCategories[catKey];
    else state.visibleCategories[catKey] = true;
    syncAll();
  },
  onShowAll100Categories: () => {
    state.visibleCategories = {};
    for (const req of CHECKLIST_REQUIREMENTS_MAP.values()) {
      for (const k of req.categoryKeys) state.visibleCategories[k] = true;
      for (const k of req.focusCategoryKeys || []) state.visibleCategories[k] = true;
    }
    syncAll();
  },
  onHideAllCategories: () => {
    state.visibleCategories = {};
    syncAll();
  },
  onRouteVisibleMarkers: () => {
    if (!mapData) return;
    const keys = Object.keys(state.visibleCategories).filter(
      (k) => state.visibleCategories[k]
    );
    if (keys.length === 0) {
      showTransientNotice('Toggle at least 1 category on first!');
      return;
    }
    const route = buildCategoryRoute(
      keys,
      'Custom Visible Markers Route',
      `${keys.length} active map categories`,
      mapData,
      state,
      getStartPoint()
    );
    activateRoute(route, 'No incomplete markers in the currently visible categories!');
  },
  onLoadVehicleSpawns: async () => {
    if (!mapData) return;
    loadingTextEl.textContent = 'Loading 398 vehicle spawn categories...';
    loadingPillEl.hidden = false;
    mapData = await loadDeferredVehicleSpawns(mapData);
    loadingPillEl.hidden = true;
    syncAll();
  },
  onSelectMarkerFromSearch: (marker) => {
    state.visibleCategories[marker.categoryKey] = true;
    syncAll();
    mapCtrl.flyToMarker(marker, 14);
    mapCtrl.openMarkerPopup(marker);
  },
  onToggleSetting: (key) => {
    state.settings[key] = !state.settings[key];
    if (key === 'showDistricts' && mapData) {
      mapCtrl.syncDistricts(mapData.districts, state.settings.showDistricts);
    }
    syncAll();
  },
  onClearCustomStart: () => {
    state.settings.customStart = null;
    syncAll();
  },
  onDeletePin: (pinId) => {
    state.customPins = state.customPins.filter((p) => p.id !== pinId);
    syncAll();
  },
  onFlyToPin: (pinId) => {
    const pin = state.customPins.find((p) => p.id === pinId);
    if (!pin) return;
    mapCtrl.flyToMarker(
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
  },
  onOpenBackupModal: () => {
    openStorageModal();
  },
  onStartRegionalSweep: (zoneId: ZoneId) => {
    if (!mapData) return;
    const route = buildRegionalCombinedRoute(zoneId, mapData, state, getStartPoint());
    activateRoute(route, 'All optimal collectibles in this region are already completed!');
  },
  onStartSecretRoute: (def) => {
    if (!mapData) return;
    const route = def.ordered
      ? buildOrderedRoute(def.categoryKeys, def.title, def.subtitle, mapData, state)
      : buildCategoryRoute(
          def.categoryKeys,
          def.title,
          def.subtitle,
          mapData,
          state,
          getStartPoint()
        );
    activateRoute(route, `All stops for "${def.title}" are already completed!`);
  },
  onFilterSecretRoute: (def) => {
    state.visibleCategories = {};
    for (const k of def.categoryKeys) {
      state.visibleCategories[k] = true;
    }
    syncAll();
    showTransientNotice(`Showing ${def.title} on map`);
  },
});

const stepHudUI = new StepHudUI('step-hud', {
  onPrev: () => {
    if (!activeRoute || activeRoute.currentIndex <= 0) return;
    mapCtrl.closePopup();
    activeRoute.currentIndex -= 1;
    syncAll();
    if (state.settings.autoAdvanceCamera) {
      mapCtrl.flyToMarker(activeRoute.stops[activeRoute.currentIndex].marker, 13);
    }
  },
  onCompleteAndNext: () => {
    if (!activeRoute) return;
    mapCtrl.closePopup();
    const currStop = activeRoute.stops[activeRoute.currentIndex];
    if (currStop) {
      if (currStop.linkedReqId === 'vaults_hit') {
        state.completedVaults[currStop.markerId] = true;
        state.completedMarkers[currStop.markerId] = true;
      } else {
        toggleMarkerCompleted(currStop.marker, true);
      }
    }
    if (activeRoute.currentIndex < activeRoute.stops.length - 1) {
      activeRoute.currentIndex += 1;
      syncAll();
      if (state.settings.autoAdvanceCamera) {
        mapCtrl.flyToMarker(activeRoute.stops[activeRoute.currentIndex].marker, 13);
      }
    } else {
      const finishedTitle = activeRoute.title;
      activeRoute = null;
      syncAll();
      showTransientNotice(`Route complete: ${finishedTitle}!`);
    }
  },
  onSkipNext: () => {
    if (!activeRoute) return;
    mapCtrl.closePopup();
    if (activeRoute.currentIndex < activeRoute.stops.length - 1) {
      activeRoute.currentIndex += 1;
      syncAll();
      if (state.settings.autoAdvanceCamera) {
        mapCtrl.flyToMarker(activeRoute.stops[activeRoute.currentIndex].marker, 13);
      }
    }
  },
  onCenterCurrent: () => {
    if (!activeRoute) return;
    const s = activeRoute.stops[activeRoute.currentIndex];
    if (s) mapCtrl.flyToMarker(s.marker, 14);
  },
  onFitAll: () => {
    if (activeRoute) mapCtrl.fitRouteBounds(activeRoute);
  },
  onExitRoute: () => {
    activeRoute = null;
    syncAll();
  },
  onJumpToStop: (index) => {
    if (!activeRoute) return;
    if (index >= 0 && index < activeRoute.stops.length) {
      mapCtrl.closePopup();
      activeRoute.currentIndex = index;
      syncAll();
      mapCtrl.flyToMarker(activeRoute.stops[index].marker, 13.5);
    }
  },
  onOpenScreenshot: (url, caption) => {
    lightboxImg.src = url;
    lightboxCaption.textContent = caption;
    lightboxDialog.showModal();
  },
});

function updateTilesetButtons(styleId: MapStyleId): void {
  document.querySelectorAll<HTMLButtonElement>('.tileset-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.style === styleId);
  });
}

// Sidebar collapse toggle
document.getElementById('toggle-sidebar')?.addEventListener('click', () => {
  const collapsed = appEl.classList.toggle('sidebar-collapsed');
  document
    .getElementById('toggle-sidebar')
    ?.setAttribute('aria-expanded', String(!collapsed));
  window.setTimeout(() => mapCtrl.resize(), 240);
});

// Day/Night switcher
document.querySelectorAll<HTMLButtonElement>('.tileset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const styleId = btn.dataset.style as MapStyleId;
    if (!styleId) return;
    state.settings.mapStyle = styleId;
    updateTilesetButtons(styleId);
    mapCtrl.setStyle(styleId);
    saveStateDebounced(state);
  });
});
updateTilesetButtons(state.settings.mapStyle);

// Dialogs
document.getElementById('open-about-btn')?.addEventListener('click', () => {
  aboutDialog.showModal();
});
document.getElementById('about-close-btn')?.addEventListener('click', () => {
  aboutDialog.close();
});
aboutDialog.addEventListener('click', (e) => {
  if (e.target === aboutDialog) aboutDialog.close();
});
document.getElementById('open-storage-btn')?.addEventListener('click', () => {
  openStorageModal();
});
document.getElementById('storage-close-btn')?.addEventListener('click', () => {
  storageDialog.close();
});
storageDialog.addEventListener('click', (e) => {
  if (e.target === storageDialog) storageDialog.close();
});

function getSelectedImportMode(): 'replace' | 'merge' {
  const checked = document.querySelector<HTMLInputElement>(
    'input[name="storage-import-mode"]:checked'
  );
  return checked?.value === 'merge' ? 'merge' : 'replace';
}

document.getElementById('storage-download-btn')?.addEventListener('click', () => {
  downloadBackupFile();
  setStorageFeedback('success', 'Downloaded backup .json file.');
});

document.getElementById('storage-copy-btn')?.addEventListener('click', async () => {
  const json = serializeBackup(state);
  try {
    await navigator.clipboard.writeText(json);
    setStorageFeedback('success', 'Copied backup JSON to clipboard.');
  } catch {
    storagePasteInput.value = json;
    storagePasteInput.focus();
    storagePasteInput.select();
    try {
      document.execCommand('copy');
      setStorageFeedback('success', 'Copied backup JSON (also placed in box below).');
    } catch {
      setStorageFeedback('success', 'Backup JSON placed in box below — copy it manually.');
    }
  }
});

async function handleStorageFile(file: File): Promise<void> {
  try {
    const txt = await file.text();
    const summary = applyImportedJson(txt, getSelectedImportMode());
    setStorageFeedback('success', summary);
  } catch (err) {
    setStorageFeedback(
      'error',
      err instanceof Error ? err.message : 'Invalid backup JSON file.'
    );
  }
}

storageFileInput.addEventListener('change', async () => {
  const file = storageFileInput.files?.[0];
  storageFileInput.value = '';
  if (file) await handleStorageFile(file);
});

storageDropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  storageDropzone.classList.add('is-dragover');
});
storageDropzone.addEventListener('dragleave', () => {
  storageDropzone.classList.remove('is-dragover');
});
storageDropzone.addEventListener('drop', async (e) => {
  e.preventDefault();
  storageDropzone.classList.remove('is-dragover');
  const file = e.dataTransfer?.files?.[0];
  if (file) await handleStorageFile(file);
});

document.getElementById('storage-paste-import-btn')?.addEventListener('click', () => {
  const raw = storagePasteInput.value.trim();
  if (!raw) {
    setStorageFeedback('error', 'Paste backup JSON in the box above first.');
    return;
  }
  try {
    const summary = applyImportedJson(raw, getSelectedImportMode());
    storagePasteInput.value = '';
    setStorageFeedback('success', summary);
  } catch (err) {
    setStorageFeedback(
      'error',
      err instanceof Error ? err.message : 'Invalid backup JSON.'
    );
  }
});

document.getElementById('storage-reset-btn')?.addEventListener('click', () => {
  if (resetAllProgress()) {
    setStorageFeedback('success', 'All progress has been reset to 0%.');
  }
});

document.getElementById('lightbox-close')?.addEventListener('click', () => {
  lightboxDialog.close();
});
lightboxDialog.addEventListener('click', (e) => {
  if (e.target === lightboxDialog) lightboxDialog.close();
});

// Context menu actions
document.getElementById('ctx-add-pin')?.addEventListener('click', () => {
  contextMenuEl.hidden = true;
  if (!pendingCtxPoint) return;
  const title = window.prompt('Personal Pin Title:', 'Map Note');
  if (!title) return;
  const note = window.prompt('Optional note:', '') || '';
  state.customPins.push({
    id: `pin_${Date.now()}`,
    title,
    note,
    x: pendingCtxPoint.x,
    y: pendingCtxPoint.y,
    lng: pendingCtxPoint.lng,
    lat: pendingCtxPoint.lat,
    createdAt: Date.now(),
  });
  syncAll();
});

document.getElementById('ctx-set-start')?.addEventListener('click', () => {
  contextMenuEl.hidden = true;
  if (!pendingCtxPoint) return;
  state.settings.customStart = { ...pendingCtxPoint };
  syncAll();
  showTransientNotice('Route start point updated!');
});

document.getElementById('ctx-clear-start')?.addEventListener('click', () => {
  contextMenuEl.hidden = true;
  state.settings.customStart = null;
  syncAll();
});

document.getElementById('ctx-copy-coords')?.addEventListener('click', () => {
  contextMenuEl.hidden = true;
  if (!pendingCtxPoint) return;
  const txt = `${pendingCtxPoint.x.toFixed(2)}, ${pendingCtxPoint.y.toFixed(2)}`;
  navigator.clipboard?.writeText(txt).catch(() => {});
  showTransientNotice(`Copied coords: ${txt}`);
});

window.addEventListener('click', (e) => {
  if (!contextMenuEl.hidden && !contextMenuEl.contains(e.target as Node)) {
    contextMenuEl.hidden = true;
  }
});

// Keyboard shortcuts for active route navigation
window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (!activeRoute) return;

  if (e.code === 'Space') {
    e.preventDefault();
    document.getElementById('hud-complete-btn')?.click();
  } else if (e.code === 'ArrowRight') {
    e.preventDefault();
    document.getElementById('hud-skip-btn')?.click();
  } else if (e.code === 'ArrowLeft') {
    e.preventDefault();
    document.getElementById('hud-prev-btn')?.click();
  }
});

// Initial render + async dataset loading
sidebarUI.render(state, null, null);

async function bootstrapData(): Promise<void> {
  dataBannerEl.hidden = true;
  loadingPillEl.hidden = false;
  try {
    mapData = await loadCoreMapData((loaded, total) => {
      loadingTextEl.textContent = `Loading Leonida datasets (${loaded}/${total})...`;
    });
    loadingPillEl.hidden = true;
    mapCtrl.syncDistricts(mapData.districts, state.settings.showDistricts);
    syncAll();
  } catch (err) {
    console.error('Failed to load map datasets:', err);
    loadingPillEl.hidden = true;
    dataBannerEl.hidden = false;
    dataBannerEl.innerHTML = `
      <span>Could not load GTAVIMap datasets. Check connection and retry.</span>
      <button type="button" id="retry-load-btn" class="btn-xs btn-primary">Retry</button>
    `;
    document
      .getElementById('retry-load-btn')
      ?.addEventListener('click', () => bootstrapData());
  }
}

bootstrapData();
