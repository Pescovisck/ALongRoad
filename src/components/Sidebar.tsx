import { useEffect, useRef } from 'react';
import {
  ChevronLeft,
  HelpCircle,
  QrCode,
  Search,
} from 'lucide-react';
import { computeProgress } from '../state/store';
import type {
  ActiveRoute,
  AppState,
  GameMarker,
  GuideStepDef,
  LoadedMapData,
  SecretRouteDef,
  SidebarTab,
  TravelMode,
  ZoneId,
} from '../types';
import { AppLogo } from './AppLogo';
import { NumberTicker } from './magic/NumberTicker';
import { ChecklistTab } from './tabs/ChecklistTab';
import { ExploreTab } from './tabs/ExploreTab';
import { RouteTab } from './tabs/RouteTab';
import { SecretsTab } from './tabs/SecretsTab';
import { Button } from './ui/button';
import { Tabs, TabsList, TabsTrigger } from './ui/tabs';

export function Sidebar({
  state,
  data,
  activeRoute,
  currentTab,
  collapsed,
  pickingStart,
  syncPeerCount,
  dataError,
  onRetryLoad,
  onChangeTab,
  onToggleCollapsed,
  onStartPickStart,
  onCancelPickStart,
  onOpenBackupModal,
  onOpenAboutModal,
  onOpenCommandPalette,
  onStartStepRoute,
  onFilterStepMap,
  onStartRequirementRoute,
  onFocusCategoriesOnMap,
  onToggleMission,
  onToggleChapter,
  onToggleVideoGame,
  onSetManualCount,
  onToggleCategory,
  onShowAll100Categories,
  onShowAllCategories,
  onToggleCategoryGroup,
  onHideAllCategories,
  onRouteVisibleMarkers,
  onLoadVehicleSpawns,
  onLoadGtadbLandmarks,
  onSelectMarkerFromSearch,
  onToggleSetting,
  onClearCustomStart,
  onDeletePin,
  onFlyToPin,
  onStartRegionalSweep,
  onStartSampleSecret,
  onStartSecretRoute,
  onFilterSecretRoute,
  onToggleTrophy,
  onLocateTrophyMarker,
  onShowTrophiesOnMap,
  onRouteTrophyLocations,
  onRouteTrophy,
  onFilterTrophyMap,
  onChangeTravelMode,
}: {
  state: AppState;
  data: LoadedMapData | null;
  activeRoute: ActiveRoute | null;
  currentTab: SidebarTab;
  collapsed: boolean;
  pickingStart: boolean;
  syncPeerCount: number;
  dataError: string | null;
  onRetryLoad: () => void;
  onChangeTab: (tab: SidebarTab) => void;
  onToggleCollapsed: () => void;
  onStartPickStart: () => void;
  onCancelPickStart: () => void;
  onOpenBackupModal: () => void;
  onOpenAboutModal: () => void;
  onOpenCommandPalette: () => void;
  onStartStepRoute: (step: GuideStepDef) => void;
  onFilterStepMap: (step: GuideStepDef) => void;
  onStartRequirementRoute: (reqId: string) => void;
  onFocusCategoriesOnMap: (catKeys: string[]) => void;
  onToggleMission: (missionId: string) => void;
  onToggleChapter: (chapter: number, markComplete: boolean) => void;
  onToggleVideoGame: (vgId: string) => void;
  onSetManualCount: (reqId: string, val: number) => void;
  onToggleCategory: (catKey: string) => void;
  onShowAll100Categories: () => void;
  onShowAllCategories: () => void;
  onToggleCategoryGroup: (catKeys: string[], enabled: boolean) => void;
  onHideAllCategories: () => void;
  onRouteVisibleMarkers: () => void;
  onLoadVehicleSpawns: () => Promise<void> | void;
  onLoadGtadbLandmarks: () => Promise<void> | void;
  onSelectMarkerFromSearch: (marker: GameMarker) => void;
  onToggleSetting: (
    key: 'hideCompleted' | 'showDistricts' | 'autoAdvanceCamera'
  ) => void;
  onClearCustomStart: () => void;
  onDeletePin: (pinId: string) => void;
  onFlyToPin: (pinId: string) => void;
  onStartRegionalSweep: (zoneId: ZoneId) => void;
  onStartSampleSecret: () => void;
  onStartSecretRoute: (def: SecretRouteDef) => void;
  onFilterSecretRoute: (def: SecretRouteDef) => void;
  onToggleTrophy: (trophyId: string) => void;
  onLocateTrophyMarker: (trophyId: string) => void;
  onShowTrophiesOnMap: () => void;
  onRouteTrophyLocations: () => void;
  onRouteTrophy: (trophyId: string) => void;
  onFilterTrophyMap: (trophyId: string) => void;
  onChangeTravelMode: (mode: TravelMode) => void;
}) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const tabScrollTopRef = useRef<Record<SidebarTab, number>>({
    route: 0,
    checklist: 0,
    secrets: 0,
    explore: 0,
  });

  const handleTabChange = (nextTab: string) => {
    const tab = nextTab as SidebarTab;
    if (scrollContainerRef.current) {
      tabScrollTopRef.current[currentTab] = scrollContainerRef.current.scrollTop;
    }
    onChangeTab(tab);
  };

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = tabScrollTopRef.current[currentTab] ?? 0;
    }
  }, [currentTab]);

  const snap = computeProgress(state, data);

  return (
    <>
      <div
        className={`fixed inset-0 z-20 bg-black/45 transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:hidden ${
          collapsed
            ? 'pointer-events-none opacity-0'
            : 'pointer-events-auto opacity-100'
        }`}
        onClick={onToggleCollapsed}
        aria-hidden="true"
      />

      <div
        className={`fixed bottom-0 left-0 top-0 z-30 flex w-[min(370px,88vw)] will-change-transform transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:w-[390px] ${
          collapsed ? '-translate-x-full' : 'translate-x-0'
        }`}
      >
        <aside
          id="sidebar"
          aria-label="100% Completion Guide and Map Controls"
          aria-hidden={collapsed}
          inert={collapsed ? true : undefined}
          className="flex h-full w-full flex-col border-r border-[#36284c] bg-[#181124]/95 shadow-[8px_0_32px_rgba(0,0,0,0.65)] backdrop-blur-md"
        >
        <div className="border-b border-[#36284c] bg-gradient-to-b from-[#211832] to-[#181124] px-3.5 pt-3">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <AppLogo className="h-9 w-9 shrink-0 drop-shadow-[0_2px_10px_rgba(255,59,154,0.35)]" />
              <div className="min-w-0">
                <h1 className="truncate text-[14px] font-bold leading-tight text-[#f3effa]">
                  A Long Road
                </h1>
                <p className="truncate text-[10.5px] text-[#a89bc0]">
                  GTA VI 100% Map &amp; Fastest Route
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                id="open-cmdk-btn"
                onClick={onOpenCommandPalette}
                title="Quick Search (Ctrl+K)"
                aria-label="Quick Search (Ctrl+K)"
                className="h-7 gap-1 rounded-full px-2 text-[11px] font-medium"
              >
                <Search className="h-3 w-3" />
                <span className="font-mono text-[10px] text-[#a89bc0]">
                  Ctrl K
                </span>
              </Button>
              <Button
                size="sm"
                variant={syncPeerCount > 0 ? 'secondary' : 'cyan'}
                id="open-storage-btn"
                onClick={onOpenBackupModal}
                title="QR Sync & Backup Progress"
                aria-label="QR Sync & Backup Progress"
                className={`h-7 rounded-full px-2.5 text-[11.5px] ${
                  syncPeerCount > 0
                    ? 'border-[#2ee59d]/55 bg-[#2ee59d]/15 text-[#2ee59d] hover:bg-[#2ee59d]/25'
                    : ''
                }`}
              >
                {syncPeerCount > 0 ? (
                  <>
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#2ee59d]" />
                    Live ({syncPeerCount})
                  </>
                ) : (
                  <>
                    <QrCode className="h-3.5 w-3.5" />
                    Sync
                  </>
                )}
              </Button>
              <Button
                size="icon"
                variant="secondary"
                id="open-about-btn"
                onClick={onOpenAboutModal}
                title="Features, Controls & Help"
                aria-label="Features, Controls & Help"
                className="h-7 w-7 rounded-full"
              >
                <HelpCircle className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <section
            aria-label="100% Completion Progress"
            className="mb-2.5 rounded-xl border border-[#36284c] bg-[#221833] px-3 py-2.5"
          >
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#a89bc0]">
                100% Completion
              </span>
              <NumberTicker
                value={snap.totalPercent}
                className="text-xl font-black text-[#2ee59d] tabular-nums"
              />
            </div>

            <div
              className="mb-2 flex h-2 overflow-hidden rounded-full bg-[#100c17]"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Number(snap.totalPercent.toFixed(1))}
            >
              <div
                className="h-full bg-[#ff3b9a] transition-all duration-300"
                style={{ width: `${snap.storyPercent}%` }}
              />
              <div
                className="h-full bg-[#00d4ff] transition-all duration-300"
                style={{ width: `${snap.tasksPercent}%` }}
              />
              <div
                className="h-full bg-[#ffd166] transition-all duration-300"
                style={{ width: `${snap.explorationPercent}%` }}
              />
              <div
                className="h-full bg-[#2ee59d] transition-all duration-300"
                style={{ width: `${snap.discoveryPercent}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-x-2.5 gap-y-1 text-[11px] text-[#a89bc0]">
              <span className="inline-flex items-center gap-1.5">
                <i className="inline-block h-2 w-2 rounded-full bg-[#ff3b9a]" />
                Story {snap.storyPercent.toFixed(1)}/50%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="inline-block h-2 w-2 rounded-full bg-[#00d4ff]" />
                Tasks {snap.tasksPercent.toFixed(1)}/27%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="inline-block h-2 w-2 rounded-full bg-[#ffd166]" />
                Explore {snap.explorationPercent.toFixed(1)}/20%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="inline-block h-2 w-2 rounded-full bg-[#2ee59d]" />
                Disc. {snap.discoveryPercent.toFixed(1)}/3%
              </span>
            </div>
          </section>

          <Tabs value={currentTab} onValueChange={handleTabChange}>
            <TabsList aria-label="Sidebar views">
              <TabsTrigger value="route" data-tab="route">
                100% Route
              </TabsTrigger>
              <TabsTrigger value="checklist" data-tab="checklist">
                Checklist
              </TabsTrigger>
              <TabsTrigger value="secrets" data-tab="secrets">
                Extras
              </TabsTrigger>
              <TabsTrigger value="explore" data-tab="explore">
                Explore
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {dataError && (
          <div className="flex items-center justify-between gap-2 border-b border-[#ff5a6e] bg-[#ff5a6e]/15 px-3.5 py-2 text-xs text-[#ffd6dc]">
            <span>{dataError}</span>
            <Button size="xs" onClick={onRetryLoad}>
              Retry
            </Button>
          </div>
        )}

        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto px-3.5 pt-3 vice-scroll"
        >
          {currentTab === 'route' && (
            <RouteTab
              state={state}
              data={data}
              snap={snap}
              activeRoute={activeRoute}
              pickingStart={pickingStart}
              onStartPickStart={onStartPickStart}
              onCancelPickStart={onCancelPickStart}
              onStartStepRoute={onStartStepRoute}
              onFilterStepMap={onFilterStepMap}
              onStartRegionalSweep={onStartRegionalSweep}
              onStartSampleSecret={onStartSampleSecret}
              onClearCustomStart={onClearCustomStart}
              onChangeTravelMode={onChangeTravelMode}
              onJumpToChecklist={() => handleTabChange('checklist')}
            />
          )}
          {currentTab === 'checklist' && (
            <ChecklistTab
              state={state}
              data={data}
              snap={snap}
              onToggleMission={onToggleMission}
              onToggleChapter={onToggleChapter}
              onToggleVideoGame={onToggleVideoGame}
              onSetManualCount={onSetManualCount}
              onStartRequirementRoute={onStartRequirementRoute}
              onFocusCategoriesOnMap={onFocusCategoriesOnMap}
            />
          )}
          {currentTab === 'secrets' && (
            <SecretsTab
              state={state}
              data={data}
              snap={snap}
              activeRoute={activeRoute}
              onStartSecretRoute={onStartSecretRoute}
              onFilterSecretRoute={onFilterSecretRoute}
              onToggleTrophy={onToggleTrophy}
              onLocateTrophyMarker={onLocateTrophyMarker}
              onShowTrophiesOnMap={onShowTrophiesOnMap}
              onRouteTrophyLocations={onRouteTrophyLocations}
              onRouteTrophy={onRouteTrophy}
              onFilterTrophyMap={onFilterTrophyMap}
            />
          )}
          {currentTab === 'explore' && (
            <ExploreTab
              state={state}
              data={data}
              onToggleCategory={onToggleCategory}
              onShowAll100Categories={onShowAll100Categories}
              onShowAllCategories={onShowAllCategories}
              onToggleCategoryGroup={onToggleCategoryGroup}
              onHideAllCategories={onHideAllCategories}
              onRouteVisibleMarkers={onRouteVisibleMarkers}
              onLoadVehicleSpawns={onLoadVehicleSpawns}
              onLoadGtadbLandmarks={onLoadGtadbLandmarks}
              onSelectMarkerFromSearch={onSelectMarkerFromSearch}
              onToggleSetting={onToggleSetting}
              onFlyToPin={onFlyToPin}
              onDeletePin={onDeletePin}
              onOpenBackupModal={onOpenBackupModal}
            />
          )}
        </div>
        </aside>

        <button
          id="toggle-sidebar"
          type="button"
          onClick={onToggleCollapsed}
          title={collapsed ? 'Open sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Open sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          className="absolute left-full top-3.5 grid h-12 w-6 cursor-pointer place-items-center rounded-r-lg border border-l-0 border-[#36284c] bg-[#181124]/95 text-[#f3effa] shadow-[4px_2px_14px_rgba(0,0,0,0.45)] backdrop-blur-md transition-colors hover:border-[#ff3b9a]"
        >
          <ChevronLeft
            className={`h-4 w-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              collapsed ? 'rotate-180' : 'rotate-0'
            }`}
          />
        </button>
      </div>
    </>
  );
}
