import { useMemo, useState } from 'react';
import {
  Car,
  ChevronDown,
  Compass,
  Eye,
  EyeOff,
  HardDriveDownload,
  Landmark,
  Layers,
  Loader2,
  MapPin,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { resolveCategoryColor } from '../../config/markerColors';
import type {
  AppState,
  GameMarker,
  LoadedMapData,
  MarkerCategory,
} from '../../types';
import { CategoryIconBadge } from '../CategoryIconBadge';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
import { Switch } from '../ui/switch';

const VEHICLE_CLASS_LABELS: Record<string, string> = {
  native_vehicle_bicycles: 'Bicycles',
  native_vehicle_boats: 'Boats',
  native_vehicle_bus: 'Buses',
  native_vehicle_cars_classic: 'Cars — Classic',
  native_vehicle_cars_compact: 'Cars — Compact',
  native_vehicle_cars_convertible: 'Cars — Convertible',
  native_vehicle_cars_coupe: 'Cars — Coupe',
  native_vehicle_cars_custom: 'Cars — Custom',
  native_vehicle_cars_electric: 'Cars — Electric',
  native_vehicle_cars_hyper: 'Cars — Hyper',
  native_vehicle_cars_luxury: 'Cars — Luxury',
  native_vehicle_cars_muscle: 'Cars — Muscle',
  native_vehicle_cars_off_road: 'Cars — Off-Road',
  native_vehicle_cars_pickup: 'Cars — Pickup',
  native_vehicle_cars_sedan: 'Cars — Sedan',
  native_vehicle_cars_sport: 'Cars — Sport',
  native_vehicle_cars_sport_classic: 'Cars — Sport Classic',
  native_vehicle_cars_super: 'Cars — Super',
  native_vehicle_cars_suv: 'Cars — SUV',
  native_vehicle_drones: 'Drones',
  native_vehicle_helicopters: 'Helicopters',
  native_vehicle_industrial: 'Industrial',
  native_vehicle_law: 'Law Enforcement',
  native_vehicle_motorbikes: 'Motorbikes',
  native_vehicle_other: 'Other Vehicles',
  native_vehicle_planes: 'Planes',
  native_vehicle_quadbikes: 'Quadbikes',
  native_vehicle_trailers: 'Trailers',
  native_vehicle_trucks: 'Trucks',
  native_vehicle_unique: 'Unique Vehicles',
  native_vehicle_utility: 'Utility',
  native_vehicle_vans: 'Vans',
};

function isVehicleModelCategory(cat: MarkerCategory): boolean {
  return cat.isVehicleSpawn || cat.groupKey.startsWith('native_vehicle_');
}

function formatVehicleClassName(groupKey: string, fallbackName: string): string {
  return (
    VEHICLE_CLASS_LABELS[groupKey] ||
    fallbackName.replace(/^(Native\s+)?Vehicle\s+/i, '')
  );
}

interface CategoryGroupEntry {
  groupKey: string;
  groupName: string;
  cats: MarkerCategory[];
}

export function ExploreTab({
  state,
  data,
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
  onFlyToPin,
  onDeletePin,
  onOpenBackupModal,
}: {
  state: AppState;
  data: LoadedMapData | null;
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
  onFlyToPin: (pinId: string) => void;
  onDeletePin: (pinId: string) => void;
  onOpenBackupModal: () => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [vehicleQuery, setVehicleQuery] = useState('');
  const [vehicleCatalogOpen, setVehicleCatalogOpen] = useState(false);
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [gtadbQuery, setGtadbQuery] = useState('');
  const [gtadbCatalogOpen, setGtadbCatalogOpen] = useState(false);
  const [loadingGtadb, setLoadingGtadb] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    {
      illegal_operations: true,
      robberies: true,
      exploration: true,
    }
  );

  const q = searchQuery.trim().toLowerCase();
  const vq = vehicleQuery.trim().toLowerCase();
  const gq = gtadbQuery.trim().toLowerCase();

  const searchMatches = useMemo(() => {
    if (q.length < 2 || !data) return [];
    const matches: GameMarker[] = [];
    for (const m of data.markers) {
      if (
        m.name.toLowerCase().includes(q) ||
        m.regionName.toLowerCase().includes(q) ||
        m.categoryKey.toLowerCase().includes(q) ||
        m.realWorldRef?.toLowerCase().includes(q)
      ) {
        matches.push(m);
        if (matches.length >= 30) break;
      }
    }
    return matches;
  }, [q, data]);

  const {
    mainGroups,
    vehicleCatalogGroups,
    gtadbCatalogCats,
    coreCategoryCount,
    coreMarkerCount,
    totalVehicleCats,
    allVehicleCatKeys,
    activeVehicleCount,
    totalGtadbCats,
    totalGtadbMarkers,
    allGtadbCatKeys,
    activeGtadbCount,
  } = useMemo(() => {
    if (!data) {
      return {
        mainGroups: [] as CategoryGroupEntry[],
        vehicleCatalogGroups: [] as CategoryGroupEntry[],
        gtadbCatalogCats: [] as MarkerCategory[],
        coreCategoryCount: 0,
        coreMarkerCount: 0,
        totalVehicleCats: 0,
        allVehicleCatKeys: [] as string[],
        activeVehicleCount: 0,
        totalGtadbCats: 0,
        totalGtadbMarkers: 0,
        allGtadbCatKeys: [] as string[],
        activeGtadbCount: 0,
      };
    }

    const mainMap = new Map<string, CategoryGroupEntry>();
    const vehicleMap = new Map<string, CategoryGroupEntry>();
    const gtadbList: MarkerCategory[] = [];
    let coreCats = 0;
    let coreMarkers = 0;
    let vehicleCats = 0;
    let activeVehicles = 0;
    let gtadbCatsCount = 0;
    let gtadbMarkersCount = 0;
    let activeGtadb = 0;
    const vehicleKeys: string[] = [];
    const gtadbKeys: string[] = [];
    const vehicleFilter = vq || q;
    const gtadbFilter = gq || q;

    for (const cat of data.categories) {
      if (isVehicleModelCategory(cat)) {
        vehicleCats += 1;
        vehicleKeys.push(cat.key);
        if (state.visibleCategories[cat.key]) activeVehicles += 1;

        const className = formatVehicleClassName(cat.groupKey, cat.groupName);
        if (
          vehicleFilter &&
          !cat.name.toLowerCase().includes(vehicleFilter) &&
          !className.toLowerCase().includes(vehicleFilter)
        ) {
          continue;
        }

        const entry = vehicleMap.get(cat.groupKey) || {
          groupKey: cat.groupKey,
          groupName: className,
          cats: [],
        };
        entry.cats.push(cat);
        vehicleMap.set(cat.groupKey, entry);
      } else if (cat.isGtadbLandmark) {
        gtadbCatsCount += 1;
        gtadbMarkersCount += cat.markers.length;
        gtadbKeys.push(cat.key);
        if (state.visibleCategories[cat.key]) activeGtadb += 1;

        if (
          gtadbFilter &&
          !cat.name.toLowerCase().includes(gtadbFilter) &&
          !cat.groupName.toLowerCase().includes(gtadbFilter)
        ) {
          continue;
        }

        gtadbList.push(cat);
      } else {
        coreCats += 1;
        coreMarkers += cat.markers.length;

        if (
          q &&
          !cat.name.toLowerCase().includes(q) &&
          !cat.groupName.toLowerCase().includes(q)
        ) {
          continue;
        }

        const entry = mainMap.get(cat.groupKey) || {
          groupKey: cat.groupKey,
          groupName: cat.groupName,
          cats: [],
        };
        entry.cats.push(cat);
        mainMap.set(cat.groupKey, entry);
      }
    }

    return {
      mainGroups: Array.from(mainMap.values()).sort((a, b) =>
        a.groupName.localeCompare(b.groupName)
      ),
      vehicleCatalogGroups: Array.from(vehicleMap.values()).sort((a, b) =>
        a.groupName.localeCompare(b.groupName)
      ),
      gtadbCatalogCats: gtadbList.sort((a, b) => a.name.localeCompare(b.name)),
      coreCategoryCount: coreCats,
      coreMarkerCount: coreMarkers,
      totalVehicleCats: vehicleCats,
      allVehicleCatKeys: vehicleKeys,
      activeVehicleCount: activeVehicles,
      totalGtadbCats: gtadbCatsCount,
      totalGtadbMarkers: gtadbMarkersCount,
      allGtadbCatKeys: gtadbKeys,
      activeGtadbCount: activeGtadb,
    };
  }, [data, q, vq, gq, state.visibleCategories]);

  const toggleGroup = (gKey: string) => {
    setExpandedGroups((prev) => ({ ...prev, [gKey]: !prev[gKey] }));
  };

  const handleLoadVehicleCatalog = async () => {
    if (!data || loadingVehicles) return;
    if (data.vehicleSpawnsLoaded) {
      setVehicleCatalogOpen((v) => !v);
      return;
    }
    setLoadingVehicles(true);
    try {
      await onLoadVehicleSpawns();
      setVehicleCatalogOpen(true);
    } finally {
      setLoadingVehicles(false);
    }
  };

  const handleLoadGtadbCatalog = async () => {
    if (!data || loadingGtadb) return;
    if (data.gtadbLandmarksLoaded) {
      setGtadbCatalogOpen((v) => !v);
      return;
    }
    setLoadingGtadb(true);
    try {
      await onLoadGtadbLandmarks();
      setGtadbCatalogOpen(true);
    } finally {
      setLoadingGtadb(false);
    }
  };

  const renderGroupAccordion = (
    grp: CategoryGroupEntry,
    autoExpand: boolean,
    surfaceClass = 'border-[#36284c] bg-[#211732]',
    showPlainSpawnCount = false
  ) => {
    const isOpen = Boolean(expandedGroups[grp.groupKey]) || autoExpand;
    const catKeys = grp.cats.map((c) => c.key);
    const activeCount = grp.cats.filter(
      (c) => state.visibleCategories[c.key]
    ).length;
    const allActive = grp.cats.length > 0 && activeCount === grp.cats.length;
    const checkState: boolean | 'indeterminate' = allActive
      ? true
      : activeCount > 0
        ? 'indeterminate'
        : false;
    const repCat = grp.cats[0];
    const grpColor = resolveCategoryColor(
      repCat?.key || '',
      grp.groupKey,
      repCat?.color
    );

    return (
      <div key={grp.groupKey} className={`rounded-xl border ${surfaceClass}`}>
        <div className="flex items-center justify-between gap-1">
          <div className="flex min-w-0 flex-1 items-center gap-2 py-2 pl-2.5">
            <Checkbox
              checked={checkState}
              onCheckedChange={() => onToggleCategoryGroup(catKeys, !allActive)}
              aria-label={`Toggle all ${grp.groupName} categories`}
            />
            <button
              type="button"
              onClick={() => onToggleCategoryGroup(catKeys, !allActive)}
              title={
                allActive
                  ? `Hide all ${grp.groupName}`
                  : `Show all ${grp.groupName}`
              }
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
            >
              <CategoryIconBadge
                icon={repCat?.icon || 'standout_vehicles_blip'}
                color={grpColor}
                size="sm"
              />
              <span className="truncate text-[12.5px] font-semibold text-[#f3effa] hover:text-white">
                {grp.groupName}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => toggleGroup(grp.groupKey)}
            aria-expanded={isOpen}
            aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${grp.groupName}`}
            className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-r-xl px-2.5 py-2 text-left transition-colors hover:bg-white/[0.04]"
          >
            <Badge variant={activeCount > 0 ? 'cyan' : 'default'}>
              {activeCount}/{grp.cats.length}
            </Badge>
            <ChevronDown
              className={`h-3.5 w-3.5 text-[#a89bc0] transition-transform ${
                isOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {isOpen && (
          <div className="space-y-1.5 border-t border-white/5 px-2.5 pb-2.5 pt-2">
            {[...grp.cats]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((cat) => {
                const checked = Boolean(state.visibleCategories[cat.key]);
                const doneCount = cat.markers.filter(
                  (m) => state.completedMarkers[m.id]
                ).length;
                const catColor = resolveCategoryColor(
                  cat.key,
                  cat.groupKey,
                  cat.color
                );
                return (
                  <label
                    key={cat.key}
                    className="flex cursor-pointer items-center gap-2 rounded-md py-0.5 text-xs hover:text-white"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => onToggleCategory(cat.key)}
                    />
                    <CategoryIconBadge
                      icon={cat.icon}
                      color={catColor}
                      size="sm"
                    />
                    <span
                      className={`min-w-0 flex-1 truncate ${
                        checked ? 'font-medium text-[#f3effa]' : 'text-[#c9bedd]'
                      }`}
                    >
                      {cat.name}
                    </span>
                    <span
                      className="shrink-0 text-[11px] text-[#a89bc0] tabular-nums"
                      title={
                        showPlainSpawnCount
                          ? `${cat.markers.length} spawn location${cat.markers.length === 1 ? '' : 's'}`
                          : undefined
                      }
                    >
                      {showPlainSpawnCount
                        ? cat.markers.length
                        : `${doneCount}/${cat.markers.length}`}
                    </span>
                  </label>
                );
              })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3 pb-7">
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#a89bc0]" />
          <input
            id="explore-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search markers, regions, categories..."
            className="h-8 w-full rounded-lg border border-[#3a2d4f] bg-[#110c19] pl-8 pr-7 text-xs text-[#f3effa] placeholder:text-[#7c6f94] focus:border-[#ff3b9a] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-[#a89bc0] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <Button
            size="xs"
            variant="secondary"
            id="show-100-cats-btn"
            disabled={!data}
            onClick={onShowAll100Categories}
            className="w-full"
          >
            <Eye className="h-3 w-3" /> Show All 100%
          </Button>
          <Button
            size="xs"
            variant="secondary"
            id="show-all-cats-btn"
            disabled={!data}
            onClick={onShowAllCategories}
            className="w-full"
          >
            <Layers className="h-3 w-3" /> Show All
          </Button>
          <Button
            size="xs"
            variant="secondary"
            id="hide-all-cats-btn"
            onClick={onHideAllCategories}
            className="w-full"
          >
            <EyeOff className="h-3 w-3" /> Hide All
          </Button>
          <Button
            size="xs"
            id="route-visible-btn"
            disabled={!data}
            onClick={onRouteVisibleMarkers}
            className="w-full"
          >
            <Compass className="h-3 w-3" /> Route Visible
          </Button>
        </div>
      </div>

      {data && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-[#36284c] bg-[#171122] px-2.5 py-1.5 text-[11.5px] text-[#a89bc0]">
          <span>
            {coreMarkerCount.toLocaleString()} core markers • {coreCategoryCount}{' '}
            cats
          </span>
          {(data.vehicleSpawnsLoaded || data.gtadbLandmarksLoaded) && (
            <span className="font-semibold text-[#2ee59d]">
              {[
                data.vehicleSpawnsLoaded
                  ? `+${totalVehicleCats} vehicle models`
                  : '',
                data.gtadbLandmarksLoaded
                  ? `+${totalGtadbMarkers.toLocaleString()} landmarks`
                  : '',
              ]
                .filter(Boolean)
                .join(' • ')}
            </span>
          )}
        </div>
      )}

      {q.length >= 2 && data && (
        <div className="max-h-56 overflow-y-auto rounded-xl border border-[#36284c] bg-[#171122] vice-scroll">
          {searchMatches.length === 0 ? (
            <p className="p-3 text-xs text-[#a89bc0]">
              No markers matched your search.
            </p>
          ) : (
            searchMatches.map((m) => {
              const cat = data.categoriesByKey.get(m.categoryKey);
              const color =
                cat?.color ||
                m.color ||
                resolveCategoryColor(m.categoryKey, m.groupKey);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMarkerFromSearch(m)}
                  className="flex w-full cursor-pointer items-center gap-2 border-b border-white/5 px-2.5 py-2 text-left transition-colors last:border-b-0 hover:bg-[#2a1f3d]"
                >
                  <CategoryIconBadge icon={m.icon} color={color} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-[#f3effa]">
                      {m.name}
                    </span>
                    <span className="block truncate text-[11px] text-[#a89bc0]">
                      {cat?.name || m.categoryKey} • {m.regionName}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}

      <div className="space-y-1.5">
        {!data ? (
          <p className="text-xs text-[#a89bc0]">Loading categories...</p>
        ) : mainGroups.length === 0 ? (
          <p className="text-xs text-[#a89bc0]">
            No core categories matched &quot;{searchQuery}&quot;.
          </p>
        ) : (
          mainGroups.map((grp) => renderGroupAccordion(grp, q.length > 0))
        )}
      </div>

      {data && (
        <section
          id="vehicle-catalog-section"
          className="rounded-xl border border-[#00d4ff]/30 bg-[#1c152b]"
        >
          <button
            type="button"
            id="vehicle-catalog-toggle"
            onClick={handleLoadVehicleCatalog}
            aria-expanded={data.vehicleSpawnsLoaded && vehicleCatalogOpen}
            className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-left"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[#00d4ff]/35 bg-[#00d4ff]/12 text-[#00d4ff]">
                {loadingVehicles ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Car className="h-3.5 w-3.5" />
                )}
              </span>
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold leading-snug text-[#f3effa]">
                  Vehicle Spawns Catalog
                </div>
                <div className="truncate text-[11px] text-[#a89bc0]">
                  {data.vehicleSpawnsLoaded
                    ? `${activeVehicleCount}/${totalVehicleCats} vehicle models active`
                    : 'Separated by vehicle class • +11k spawns'}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Badge variant={activeVehicleCount > 0 ? 'cyan' : 'default'}>
                {data.vehicleSpawnsLoaded
                  ? `${activeVehicleCount}/${totalVehicleCats}`
                  : '+11k'}
              </Badge>
              <ChevronDown
                className={`h-4 w-4 text-[#a89bc0] transition-transform ${
                  data.vehicleSpawnsLoaded && vehicleCatalogOpen ? 'rotate-180' : ''
                }`}
              />
            </div>
          </button>

          {!data.vehicleSpawnsLoaded ? (
            <div className="border-t border-white/5 px-3 pb-3 pt-2">
              <p className="mb-2 text-[11.5px] leading-relaxed text-[#a89bc0]">
                Browse 398 specific vehicle models grouped by class (Boats,
                Sports, Planes, Helicopters, Unique Vehicles) without crowding
                the core checklist layers above.
              </p>
              <Button
                size="sm"
                variant="cyan"
                id="load-vehicles-btn"
                disabled={loadingVehicles}
                onClick={handleLoadVehicleCatalog}
                className="w-full"
              >
                {loadingVehicles ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Loading 398 Vehicle Models...
                  </>
                ) : (
                  <>
                    <Car className="h-3.5 w-3.5" />
                    Load All 398 Vehicle Models
                  </>
                )}
              </Button>
            </div>
          ) : (
            (vehicleCatalogOpen || q.length > 0) && (
              <div className="space-y-2 border-t border-white/5 px-2.5 pb-2.5 pt-2">
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[#a89bc0]" />
                    <input
                      id="vehicle-catalog-search"
                      type="text"
                      value={vehicleQuery}
                      onChange={(e) => setVehicleQuery(e.target.value)}
                      placeholder="Filter vehicle models or classes..."
                      className="h-7 w-full rounded-md border border-[#3a2d4f] bg-[#110c19] pl-7 pr-6 text-[11.5px] text-[#f3effa] placeholder:text-[#7c6f94] focus:border-[#00d4ff] focus:outline-none"
                    />
                    {vehicleQuery && (
                      <button
                        type="button"
                        onClick={() => setVehicleQuery('')}
                        aria-label="Clear vehicle filter"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer text-[#a89bc0] hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  {activeVehicleCount > 0 && (
                    <Button
                      size="xs"
                      variant="secondary"
                      id="clear-vehicles-btn"
                      onClick={() =>
                        onToggleCategoryGroup(allVehicleCatKeys, false)
                      }
                    >
                      Clear Vehicles
                    </Button>
                  )}
                </div>

                {vehicleCatalogGroups.length === 0 ? (
                  <p className="py-1 text-xs text-[#a89bc0]">
                    No vehicle classes matched.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {vehicleCatalogGroups.map((grp) =>
                      renderGroupAccordion(
                        grp,
                        Boolean(vq || q),
                        'border-[#2e2444] bg-[#171122]',
                        true
                      )
                    )}
                  </div>
                )}
              </div>
            )
          )}
        </section>
      )}

      {data && (
        <section
          id="gtadb-catalog-section"
          className="rounded-xl border border-[#2ee59d]/30 bg-[#1c152b]"
        >
          <button
            type="button"
            id="gtadb-catalog-toggle"
            onClick={handleLoadGtadbCatalog}
            aria-expanded={data.gtadbLandmarksLoaded && gtadbCatalogOpen}
            className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-left"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[#2ee59d]/35 bg-[#2ee59d]/12 text-[#2ee59d]">
                {loadingGtadb ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Landmark className="h-3.5 w-3.5" />
                )}
              </span>
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold leading-snug text-[#f3effa]">
                  GTADB Landmarks (CC BY 4.0)
                </div>
                <div className="truncate text-[11px] text-[#a89bc0]">
                  {data.gtadbLandmarksLoaded
                    ? `${activeGtadbCount}/${totalGtadbCats} layers active • ${totalGtadbMarkers.toLocaleString()} places`
                    : 'Enterable interiors, photos & real-world spots'}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Badge variant={activeGtadbCount > 0 ? 'success' : 'default'}>
                {data.gtadbLandmarksLoaded
                  ? `${activeGtadbCount}/${totalGtadbCats}`
                  : '+2k'}
              </Badge>
              <ChevronDown
                className={`h-4 w-4 text-[#a89bc0] transition-transform ${
                  data.gtadbLandmarksLoaded && gtadbCatalogOpen
                    ? 'rotate-180'
                    : ''
                }`}
              />
            </div>
          </button>

          {!data.gtadbLandmarksLoaded ? (
            <div className="border-t border-white/5 px-3 pb-3 pt-2">
              <p className="mb-2 text-[11.5px] leading-relaxed text-[#a89bc0]">
                Load named Leonida buildings, enterable interiors, hotels,
                screenshots, and real-world Florida/Miami counterparts from{' '}
                <a
                  href="https://map.gtadb.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#00d4ff] underline-offset-2 hover:underline"
                >
                  gtadb.org
                </a>{' '}
                (CC BY 4.0).
              </p>
              <Button
                size="sm"
                variant="secondary"
                id="load-gtadb-btn"
                disabled={loadingGtadb}
                onClick={handleLoadGtadbCatalog}
                className="w-full border-[#2ee59d]/40 bg-[#2ee59d]/12 text-[#2ee59d] hover:bg-[#2ee59d]/20 hover:border-[#2ee59d]"
              >
                {loadingGtadb ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Loading GTADB Landmarks...
                  </>
                ) : (
                  <>
                    <Landmark className="h-3.5 w-3.5" />
                    Load GTADB Landmarks
                  </>
                )}
              </Button>
            </div>
          ) : (
            (gtadbCatalogOpen || q.length > 0) && (
              <div className="space-y-2 border-t border-white/5 px-2.5 pb-2.5 pt-2">
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[#a89bc0]" />
                    <input
                      id="gtadb-catalog-search"
                      type="text"
                      value={gtadbQuery}
                      onChange={(e) => setGtadbQuery(e.target.value)}
                      placeholder="Filter landmark layers..."
                      className="h-7 w-full rounded-md border border-[#3a2d4f] bg-[#110c19] pl-7 pr-6 text-[11.5px] text-[#f3effa] placeholder:text-[#7c6f94] focus:border-[#2ee59d] focus:outline-none"
                    />
                    {gtadbQuery && (
                      <button
                        type="button"
                        onClick={() => setGtadbQuery('')}
                        aria-label="Clear landmark filter"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer text-[#a89bc0] hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  {activeGtadbCount > 0 && (
                    <Button
                      size="xs"
                      variant="secondary"
                      id="clear-gtadb-btn"
                      onClick={() =>
                        onToggleCategoryGroup(allGtadbCatKeys, false)
                      }
                    >
                      Clear Landmarks
                    </Button>
                  )}
                </div>

                {gtadbCatalogCats.length === 0 ? (
                  <p className="py-1 text-xs text-[#a89bc0]">
                    No landmark categories matched.
                  </p>
                ) : (
                  <div className="space-y-1.5 rounded-xl border border-[#2e2444] bg-[#171122] p-2.5">
                    {gtadbCatalogCats.map((cat) => {
                      const checked = Boolean(state.visibleCategories[cat.key]);
                      const catColor = resolveCategoryColor(
                        cat.key,
                        cat.groupKey,
                        cat.color
                      );
                      return (
                        <label
                          key={cat.key}
                          className="flex cursor-pointer items-center gap-2 rounded-md py-0.5 text-xs hover:text-white"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() => onToggleCategory(cat.key)}
                          />
                          <CategoryIconBadge
                            icon={cat.icon}
                            color={catColor}
                            size="sm"
                          />
                          <span
                            className={`min-w-0 flex-1 truncate ${
                              checked
                                ? 'font-medium text-[#f3effa]'
                                : 'text-[#c9bedd]'
                            }`}
                          >
                            {cat.name}
                          </span>
                          <span
                            className="shrink-0 text-[11px] text-[#a89bc0] tabular-nums"
                            title={`${cat.markers.length} landmarks`}
                          >
                            {cat.markers.length}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

                <div className="text-right text-[10.5px] text-[#a89bc0]">
                  Data:{' '}
                  <a
                    href="https://map.gtadb.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#00d4ff] underline-offset-2 hover:underline"
                  >
                    gtadb.org
                  </a>{' '}
                  (CC BY 4.0)
                </div>
              </div>
            )
          )}
        </section>
      )}

      <section className="rounded-xl border border-[#36284c] bg-[#211732] p-2.5">
        <h4 className="mb-1.5 text-[12.5px] font-bold text-[#f3effa]">
          Personal Map Notes ({state.customPins.length})
        </h4>
        {state.customPins.length === 0 ? (
          <p className="text-[11.5px] text-[#a89bc0]">
            Right-click anywhere on the map to add personal notes.
          </p>
        ) : (
          <div className="space-y-1">
            {state.customPins.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => onFlyToPin(p.id)}
                  className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 truncate text-xs font-medium text-[#00d4ff] hover:underline"
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#ffb703]" />
                  <span className="truncate">{p.title}</span>
                </button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => onDeletePin(p.id)}
                  aria-label={`Delete ${p.title}`}
                  className="h-6 w-6 text-[#a89bc0] hover:text-[#ff5a6e]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-2 rounded-xl border border-[#36284c] bg-[#211732] p-2.5">
        <h4 className="text-[12.5px] font-bold text-[#f3effa]">
          Map Settings &amp; Storage
        </h4>

        <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[#d6cde8]">
          <span>Hide completed markers</span>
          <Switch
            checked={state.settings.hideCompleted}
            onCheckedChange={() => onToggleSetting('hideCompleted')}
          />
        </label>
        <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[#d6cde8]">
          <span>Show Leonida region labels</span>
          <Switch
            checked={state.settings.showDistricts}
            onCheckedChange={() => onToggleSetting('showDistricts')}
          />
        </label>
        <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[#d6cde8]">
          <span>Auto-pan camera on next route step</span>
          <Switch
            checked={state.settings.autoAdvanceCamera}
            onCheckedChange={() => onToggleSetting('autoAdvanceCamera')}
          />
        </label>

        <Button
          size="sm"
          variant="secondary"
          id="explore-open-backup-btn"
          onClick={onOpenBackupModal}
          className="mt-1 w-full"
        >
          <HardDriveDownload className="h-3.5 w-3.5 text-[#00d4ff]" />
          Open Backup &amp; Storage Manager
        </Button>
      </section>
    </div>
  );
}
