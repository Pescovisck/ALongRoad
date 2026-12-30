import { useMemo, useState } from 'react';
import { Command } from 'cmdk';
import {
  Compass,
  Eye,
  EyeOff,
  HardDriveDownload,
  Moon,
  Play,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { resolveCategoryColor } from '../config/markerColors';
import { GUIDE_PHASES } from '../data/checklistData';
import { SECRET_ROUTES } from '../data/secretsRoutesData';
import type {
  GameMarker,
  GuideStepDef,
  LoadedMapData,
  MapStyleId,
  SecretRouteDef,
} from '../types';
import { CategoryIconBadge } from './CategoryIconBadge';
import { Dialog, DialogClose, DialogContent, DialogTitle } from './ui/dialog';

export function CommandPalette({
  open,
  onOpenChange,
  data,
  mapStyle,
  onStartStepRoute,
  onStartSecretRoute,
  onSelectMarker,
  onToggleMapStyle,
  onOpenBackup,
  onShowAll100,
  onHideAll,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: LoadedMapData | null;
  mapStyle: MapStyleId;
  onStartStepRoute: (step: GuideStepDef) => void;
  onStartSecretRoute: (def: SecretRouteDef) => void;
  onSelectMarker: (marker: GameMarker) => void;
  onToggleMapStyle: () => void;
  onOpenBackup: () => void;
  onShowAll100: () => void;
  onHideAll: () => void;
}) {
  const [query, setQuery] = useState('');

  const routeSteps = useMemo(
    () =>
      GUIDE_PHASES.flatMap((p) =>
        p.steps
          .filter((s) => s.routeKind !== 'none')
          .map((s) => ({ phase: p.title, step: s }))
      ),
    []
  );

  const markerHits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2 || !data) return [];
    const hits: GameMarker[] = [];
    for (const m of data.markers) {
      if (
        m.name.toLowerCase().includes(q) ||
        m.regionName.toLowerCase().includes(q) ||
        m.categoryKey.toLowerCase().includes(q) ||
        m.realWorldRef?.toLowerCase().includes(q)
      ) {
        hits.push(m);
        if (hits.length >= 25) break;
      }
    }
    return hits;
  }, [query, data]);

  const closeAndRun = (fn: () => void) => {
    onOpenChange(false);
    setQuery('');
    fn();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setQuery('');
        onOpenChange(next);
      }}
    >
      <DialogContent
        hideClose
        className="w-[min(92vw,560px)] max-w-[min(92vw,560px)] overflow-hidden p-0"
      >
        <DialogTitle className="sr-only">Quick Command Search</DialogTitle>
        <Command
          shouldFilter={false}
          className="flex flex-col bg-[#181124] text-[#f3effa]"
        >
          <div
            id="cmdk-header-row"
            className="flex items-center gap-2 border-b border-[#36284c] px-3 py-2"
          >
            <Search className="h-4 w-4 shrink-0 text-[#00d4ff]" />
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Jump to markers, Easter eggs, 100% routes, or actions..."
              className="flex-1 bg-transparent text-xs text-[#f3effa] placeholder:text-[#7c6f94] focus:outline-none"
            />
            <DialogClose
              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#3a2d4f] bg-[#251c36] text-[#a89bc0] transition-colors hover:border-[#ff3b9a] hover:text-white"
              aria-label="Close"
            >
              <X className="h-3.5 w-3.5" />
            </DialogClose>
          </div>

          <Command.List className="max-h-[360px] overflow-y-auto p-2 vice-scroll">
            <Command.Empty className="py-6 text-center text-xs text-[#a89bc0]">
              No matching routes or markers found.
            </Command.Empty>

            {markerHits.length > 0 && (
              <Command.Group
                heading="Map Markers"
                className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-[#a89bc0]"
              >
                {markerHits.map((m) => {
                  const cat = data?.categoriesByKey.get(m.categoryKey);
                  const color =
                    cat?.color ||
                    m.color ||
                    resolveCategoryColor(m.categoryKey, m.groupKey);
                  return (
                    <Command.Item
                      key={m.id}
                      value={m.id}
                      onSelect={() => closeAndRun(() => onSelectMarker(m))}
                      className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-[#f3effa] aria-selected:bg-[#2a1f3d]"
                    >
                      <CategoryIconBadge
                        icon={m.icon}
                        color={color}
                        size="sm"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">
                          {m.name}
                        </span>
                        <span className="block truncate text-[11px] text-[#a89bc0]">
                          {cat?.name || m.categoryKey} • {m.regionName}
                        </span>
                      </span>
                    </Command.Item>
                  );
                })}
              </Command.Group>
            )}

            <Command.Group
              heading="Fastest 100% Routes"
              className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-[#a89bc0]"
            >
              {routeSteps
                .filter(
                  ({ step }) =>
                    !query.trim() ||
                    step.title.toLowerCase().includes(query.toLowerCase()) ||
                    step.subtitle.toLowerCase().includes(query.toLowerCase())
                )
                .slice(0, 8)
                .map(({ step, phase }) => (
                  <Command.Item
                    key={step.id}
                    value={step.id}
                    onSelect={() => closeAndRun(() => onStartStepRoute(step))}
                    className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#f3effa] aria-selected:bg-[#2a1f3d]"
                  >
                    <Play className="h-3.5 w-3.5 shrink-0 text-[#ff3b9a]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">
                        {step.title}
                      </span>
                      <span className="block truncate text-[11px] text-[#a89bc0]">
                        {phase}
                      </span>
                    </span>
                  </Command.Item>
                ))}
            </Command.Group>

            <Command.Group
              heading="Extras: Secrets & Bonus Guides"
              className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-[#a89bc0]"
            >
              {SECRET_ROUTES.filter(
                (r) =>
                  !query.trim() ||
                  r.title.toLowerCase().includes(query.toLowerCase()) ||
                  r.subtitle.toLowerCase().includes(query.toLowerCase())
              )
                .slice(0, 8)
                .map((def) => (
                  <Command.Item
                    key={def.id}
                    value={def.id}
                    onSelect={() => closeAndRun(() => onStartSecretRoute(def))}
                    className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#f3effa] aria-selected:bg-[#2a1f3d]"
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#e879f9]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">
                        {def.title}
                      </span>
                      <span className="block truncate text-[11px] text-[#a89bc0]">
                        {def.ordered ? 'Strict Order' : 'Fastest Path'} •{' '}
                        {def.badge}
                      </span>
                    </span>
                  </Command.Item>
                ))}
            </Command.Group>

            <Command.Group
              heading="Quick Actions"
              className="text-[10.5px] font-bold uppercase tracking-wider text-[#a89bc0]"
            >
              <Command.Item
                value="toggle-map-style"
                onSelect={() => closeAndRun(onToggleMapStyle)}
                className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#f3effa] aria-selected:bg-[#2a1f3d]"
              >
                {mapStyle === 'day' ? (
                  <Moon className="h-3.5 w-3.5 text-[#00d4ff]" />
                ) : (
                  <Sun className="h-3.5 w-3.5 text-[#ffd166]" />
                )}
                <span>
                  Switch to {mapStyle === 'day' ? 'Night' : 'Day'} Map Layer
                </span>
              </Command.Item>
              <Command.Item
                value="open-backup"
                onSelect={() => closeAndRun(onOpenBackup)}
                className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#f3effa] aria-selected:bg-[#2a1f3d]"
              >
                <HardDriveDownload className="h-3.5 w-3.5 text-[#00d4ff]" />
                <span>Open Save &amp; Restore Progress</span>
              </Command.Item>
              <Command.Item
                value="show-all-100"
                onSelect={() => closeAndRun(onShowAll100)}
                className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#f3effa] aria-selected:bg-[#2a1f3d]"
              >
                <Eye className="h-3.5 w-3.5 text-[#2ee59d]" />
                <span>Show All 100% Categories on Map</span>
              </Command.Item>
              <Command.Item
                value="hide-all-cats"
                onSelect={() => closeAndRun(onHideAll)}
                className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#f3effa] aria-selected:bg-[#2a1f3d]"
              >
                <EyeOff className="h-3.5 w-3.5 text-[#a89bc0]" />
                <span>Hide All Map Categories</span>
              </Command.Item>
              <Command.Item
                value="hint-tsp"
                disabled
                className="mt-1 flex items-center gap-2 px-2 py-1 text-[11px] text-[#7c6f94]"
              >
                <Compass className="h-3 w-3" />
                <span>Tip: Type 2+ characters to search 5,794+ markers</span>
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
