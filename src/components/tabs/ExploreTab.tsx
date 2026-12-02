import { useMemo, useState } from 'react';
import {
  Car,
  ChevronDown,
  Compass,
  Eye,
  EyeOff,
  HardDriveDownload,
  MapPin,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { resolveCategoryColor } from '../../config/markerColors';
import type { AppState, GameMarker, LoadedMapData } from '../../types';
import { CategoryIconBadge } from '../CategoryIconBadge';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
import { Switch } from '../ui/switch';

export function ExploreTab({
  state,
  data,
  onToggleCategory,
  onShowAll100Categories,
  onHideAllCategories,
  onRouteVisibleMarkers,
  onLoadVehicleSpawns,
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
  onHideAllCategories: () => void;
  onRouteVisibleMarkers: () => void;
  onLoadVehicleSpawns: () => void;
  onSelectMarkerFromSearch: (marker: GameMarker) => void;
  onToggleSetting: (
    key: 'hideCompleted' | 'showDistricts' | 'autoAdvanceCamera'
  ) => void;
  onFlyToPin: (pinId: string) => void;
  onDeletePin: (pinId: string) => void;
  onOpenBackupModal: () => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    {
      illegal_operations: true,
      robberies: true,
      exploration: true,
    }
  );

  const q = searchQuery.trim().toLowerCase();

  const searchMatches = useMemo(() => {
    if (q.length < 2 || !data) return [];
    const matches: GameMarker[] = [];
    for (const m of data.markers) {
      if (
        m.name.toLowerCase().includes(q) ||
        m.regionName.toLowerCase().includes(q) ||
        m.categoryKey.toLowerCase().includes(q)
      ) {
        matches.push(m);
        if (matches.length >= 30) break;
      }
    }
    return matches;
  }, [q, data]);

  const groupedCategories = useMemo(() => {
    const groups = new Map<
      string,
      { groupName: string; cats: NonNullable<LoadedMapData['categories']> }
    >();
    if (!data) return [];
    for (const cat of data.categories) {
      if (
        q &&
        !cat.name.toLowerCase().includes(q) &&
        !cat.groupName.toLowerCase().includes(q)
      ) {
        continue;
      }
      const entry = groups.get(cat.groupKey) || {
        groupName: cat.groupName,
        cats: [],
      };
      entry.cats.push(cat);
      groups.set(cat.groupKey, entry);
    }
    return Array.from(groups.entries()).sort((a, b) =>
      a[1].groupName.localeCompare(b[1].groupName)
    );
  }, [data, q]);

  const toggleGroup = (gKey: string) => {
    setExpandedGroups((prev) => ({ ...prev, [gKey]: !prev[gKey] }));
  };

  return (
    <div className="space-y-3">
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

        <div className="flex flex-wrap gap-1.5">
          <Button
            size="xs"
            variant="secondary"
            id="show-100-cats-btn"
            disabled={!data}
            onClick={onShowAll100Categories}
          >
            <Eye className="h-3 w-3" /> Show All 100%
          </Button>
          <Button
            size="xs"
            variant="secondary"
            id="hide-all-cats-btn"
            onClick={onHideAllCategories}
          >
            <EyeOff className="h-3 w-3" /> Hide All
          </Button>
          <Button
            size="xs"
            id="route-visible-btn"
            disabled={!data}
            onClick={onRouteVisibleMarkers}
          >
            <Compass className="h-3 w-3" /> Route Visible
          </Button>
        </div>
      </div>

      {data && (
        <div className="flex items-center justify-between gap-2 whitespace-nowrap rounded-lg border border-[#36284c] bg-[#171122] px-2.5 py-1.5 text-[11.5px] text-[#a89bc0]">
          <span>
            {data.markers.length.toLocaleString()} markers •{' '}
            {data.categories.length} cats
          </span>
          {!data.vehicleSpawnsLoaded ? (
            <Button
              size="xs"
              variant="secondary"
              id="load-vehicles-btn"
              onClick={onLoadVehicleSpawns}
            >
              <Car className="h-3 w-3 text-[#00d4ff]" /> +11k Vehicles
            </Button>
          ) : (
            <span className="font-semibold text-[#2ee59d]">
              ✓ All vehicles loaded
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
        ) : (
          groupedCategories.map(([gKey, grp]) => {
            const isOpen = Boolean(expandedGroups[gKey]) || q.length > 0;
            const activeCount = grp.cats.filter(
              (c) => state.visibleCategories[c.key]
            ).length;
            const repCat = grp.cats[0];
            const grpColor = resolveCategoryColor(
              repCat?.key || '',
              gKey,
              repCat?.color
            );

            return (
              <div
                key={gKey}
                className="rounded-xl border border-[#36284c] bg-[#211732]"
              >
                <button
                  type="button"
                  onClick={() => toggleGroup(gKey)}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 px-2.5 py-2 text-left"
                  aria-expanded={isOpen}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <CategoryIconBadge
                      icon={repCat?.icon || 'standout_vehicles_blip'}
                      color={grpColor}
                      size="sm"
                    />
                    <span className="truncate text-[12.5px] font-semibold text-[#f3effa]">
                      {grp.groupName}
                    </span>
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge variant={activeCount > 0 ? 'cyan' : 'default'}>
                      {activeCount}/{grp.cats.length}
                    </Badge>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-[#a89bc0] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>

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
                            <span className="shrink-0 text-[11px] text-[#a89bc0]">
                              {doneCount}/{cat.markers.length}
                            </span>
                          </label>
                        );
                      })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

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
