import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Eye,
  EyeOff,
  Footprints,
  KeyRound,
  Lightbulb,
  List,
  Lock,
  MapPin,
  Maximize2,
  Navigation,
  Plane,
  Ship,
  X,
} from 'lucide-react';
import {
  compassBearing,
  formatDistance,
} from '../config/mapConfig';
import { resolveCategoryColor } from '../config/markerColors';
import { CHECKLIST_REQUIREMENTS_MAP } from '../data/checklistData';
import { getGangOpIntel } from '../data/gangOpValuablesData';
import { computeProgress, isMarkerCompleted } from '../state/store';
import type {
  ActiveRoute,
  AppState,
  LegSegmentMode,
  LoadedMapData,
  ResolvedVehicle,
  RouteStop,
  TravelMode,
} from '../types';
import { CategoryIconBadge } from './CategoryIconBadge';
import { TravelModeSelector } from './TravelModeSelector';
import { getBorderBeamGradient } from './magic/BorderBeam';
import { Badge } from './ui/badge';
import { Button } from './ui/button';

function formatLegModesSummary(
  stop: RouteStop,
  resolvedVehicle?: ResolvedVehicle
): string {
  const segs = stop.legSegments;
  if (!segs || segs.length === 0) return '';
  const orderedUnique: LegSegmentMode[] = [];
  for (const s of segs) {
    if (!orderedUnique.includes(s.mode)) {
      orderedUnique.push(s.mode);
    }
  }
  if (orderedUnique.length === 0) return '';

  const labelFor = (mode: LegSegmentMode, idx: number, total: number): string => {
    if (mode === 'road') return 'Road';
    if (mode === 'water') return 'Boat';
    if (mode === 'air') return total === 1 ? 'Heli direct' : 'Heli';
    // 'offroad'
    if (resolvedVehicle === 'boat') return 'Shore / On foot';
    return idx === 0 && total === 1 ? 'Off-road / Foot' : 'Off-road / Foot';
  };

  if (orderedUnique.length === 1) {
    const only = orderedUnique[0];
    if (only === 'road') return 'via road';
    if (only === 'water') return 'by water';
    if (only === 'air') return 'by air';
    return resolvedVehicle === 'boat' ? 'shore / on foot' : 'off-road / on foot';
  }

  return `(${orderedUnique.map((m, i) => labelFor(m, i, orderedUnique.length)).join(' → ')})`;
}

function cleanMarkup(text: string): string {
  return text.replace(/\[\[([^\]]+)\]\]/g, '$1');
}

function formatStopLabel(stopNum: number, rawName: string): string {
  const match = rawName.match(/^0?(\d+)\.\s+(.+)$/);
  if (!match) return `${stopNum}. ${rawName}`;
  const embeddedNum = Number(match[1]);
  const cleanName = match[2];
  if (embeddedNum === stopNum) {
    return `${stopNum}. ${cleanName}`;
  }
  return `${stopNum}. ${cleanName} (#${match[1]})`;
}

export function StepHud({
  route,
  state,
  data,
  sidebarCollapsed,
  pickingStart,
  hasCustomStart,
  travelMode,
  onChangeTravelMode,
  onTogglePickStart,
  onPrev,
  onCompleteAndNext,
  onSkipNext,
  onCenterCurrent,
  onFitAll,
  onExitRoute,
  onJumpToStop,
  onOpenScreenshot,
}: {
  route: ActiveRoute | null;
  state: AppState;
  data: LoadedMapData | null;
  sidebarCollapsed: boolean;
  pickingStart: boolean;
  hasCustomStart: boolean;
  travelMode: TravelMode;
  onChangeTravelMode: (mode: TravelMode) => void;
  onTogglePickStart: () => void;
  onPrev: () => void;
  onCompleteAndNext: () => void;
  onSkipNext: () => void;
  onCenterCurrent: () => void;
  onFitAll: () => void;
  onExitRoute: () => void;
  onJumpToStop: (index: number) => void;
  onOpenScreenshot: (url: string, caption: string) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [showUpcomingList, setShowUpcomingList] = useState(false);
  const [revealIntel, setRevealIntel] = useState(false);
  const [revealSafeCode, setRevealSafeCode] = useState(false);
  const [revealDoorCode, setRevealDoorCode] = useState(false);

  const activeStopId = route?.stops[route.currentIndex]?.markerId ?? null;
  useEffect(() => {
    setRevealIntel(false);
    setRevealSafeCode(false);
    setRevealDoorCode(false);
  }, [activeStopId]);

  if (!route || route.stops.length === 0) return null;

  const stop = route.stops[route.currentIndex];
  const m = stop.marker;
  const cat = data?.categoriesByKey.get(m.categoryKey);
  const catColor =
    cat?.color ||
    m.color ||
    resolveCategoryColor(m.categoryKey, m.groupKey);
  const done = isMarkerCompleted(state, m, data);

  let remainingDist = 0;
  for (let i = route.currentIndex + 1; i < route.stops.length; i++) {
    remainingDist += route.stops[i].legDistance;
  }

  const modeSuffix = route.ordered
    ? ''
    : formatLegModesSummary(stop, route.resolvedVehicle) ||
      (route.resolvedVehicle === 'boat'
        ? 'by water'
        : route.resolvedVehicle === 'heli'
          ? 'by air'
          : 'via road');

  let legInfo = 'Starting Stop';
  if (route.currentIndex > 0) {
    const prev = route.stops[route.currentIndex - 1].marker;
    const dir = compassBearing(prev.x, prev.y, m.x, m.y);
    legInfo = `${formatDistance(stop.legDistance)} ${dir}${modeSuffix ? ` ${modeSuffix}` : ''} from Stop #${route.currentIndex}`;
  } else if (route.startPoint) {
    const dir = compassBearing(route.startPoint.x, route.startPoint.y, m.x, m.y);
    legInfo = `${formatDistance(stop.legDistance)} ${dir}${modeSuffix ? ` ${modeSuffix}` : ''} from Start`;
  }

  const showWaterCrossing =
    !route.ordered && Boolean(stop.legRequiresWaterCrossing);
  const showOffroad =
    !route.ordered && !showWaterCrossing && Boolean(stop.legHasOffroad);
  const showShorterByHeli =
    !route.ordered &&
    route.resolvedVehicle === 'car' &&
    !stop.legRequiresWaterCrossing &&
    (stop.legDetourRatio ?? 1) >= 2.2 &&
    stop.legDistance >= 2500;

  // Collect segment modes present across active & remaining legs for the compact map legend
  const activeModesSet = new Set<LegSegmentMode>();
  if (!route.ordered) {
    for (let i = Math.max(0, route.currentIndex); i < route.stops.length; i++) {
      const segs = route.stops[i].legSegments;
      if (!segs) continue;
      for (const s of segs) {
        activeModesSet.add(s.mode);
      }
    }
    if (activeModesSet.size === 0) {
      activeModesSet.add(
        route.resolvedVehicle === 'heli'
          ? 'air'
          : route.resolvedVehicle === 'boat'
            ? 'water'
            : 'road'
      );
    }
  }

  let reqProgress: { title: string; current: number; target: number } | null =
    null;
  if (stop.linkedReqId && data) {
    const def = CHECKLIST_REQUIREMENTS_MAP.get(stop.linkedReqId);
    const rp = computeProgress(state, data).requirements.get(stop.linkedReqId);
    if (def && rp) {
      reqProgress = {
        title: def.title,
        current: rp.current,
        target: rp.target,
      };
    }
  }

  const upcomingStops = route.ordered
    ? route.stops
    : route.stops.slice(
        route.currentIndex,
        Math.min(route.stops.length, route.currentIndex + 12)
      );

  const cleanDesc = m.description ? cleanMarkup(m.description) : '';
  const cleanHint = m.hint ? cleanMarkup(m.hint) : '';
  const gangIntel = getGangOpIntel(m);

  return (
    <section
      id="step-hud"
      aria-label="Active Route Step Navigator"
      className={`border-beam-frame fixed bottom-2.5 left-1/2 z-15 w-[calc(100%-20px)] -translate-x-1/2 rounded-xl p-[2px] shadow-[0_12px_32px_rgba(0,0,0,0.65)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:bottom-4 md:w-[min(560px,calc(100vw-422px))] ${
        sidebarCollapsed
          ? 'md:-translate-x-1/2'
          : 'md:translate-x-[calc(-50%+195px)]'
      }`}
      style={{
        backgroundImage: getBorderBeamGradient(
          route.ordered ? 'purple' : 'pink'
        ),
      }}
    >
      <div
        id="step-hud-inner"
        className="max-h-[calc(100vh-72px)] overflow-y-auto rounded-[10px] bg-[#15101d] md:max-h-[calc(100vh-84px)] vice-scroll"
      >
        <div
          className={`flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2 ${
            route.ordered ? 'bg-[#a855f7]/20' : 'bg-[#ff3b9a]/14'
          }`}
        >
        <div className="min-w-0 flex-1">
          <span
            className={`block text-[10px] font-extrabold tracking-wider ${
              route.ordered ? 'text-[#e879f9]' : 'text-[#ffd166]'
            }`}
          >
            {route.ordered ? 'ORDERED STEP' : 'FASTEST ROUTE'} • STOP{' '}
            {route.currentIndex + 1} / {route.stops.length}
          </span>
          <strong className="block truncate text-[13px] font-bold text-[#f3effa]">
            {route.title}
          </strong>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Badge variant="cyan" className="mr-0.5 whitespace-nowrap">
            {formatDistance(remainingDist)} left
          </Badge>
          {!route.ordered && (
            <Button
              size="xs"
              variant={pickingStart ? 'cyan' : 'secondary'}
              id="hud-set-start-btn"
              onClick={onTogglePickStart}
              title="Pick a new start point on the map & recalculate route"
              aria-pressed={pickingStart}
              className="h-6 rounded-md px-2 text-[10.5px]"
            >
              <MapPin
                className={`h-3 w-3 ${
                  pickingStart
                    ? ''
                    : hasCustomStart
                      ? 'text-[#2ee59d]'
                      : 'text-[#00d4ff]'
                }`}
              />
              {pickingStart ? 'Pick Map…' : 'Set Start'}
            </Button>
          )}
          <Button
            size="icon"
            variant="secondary"
            id="hud-center-btn"
            onClick={onCenterCurrent}
            title="Center on current stop"
            aria-label="Center on current stop"
            className="h-6 w-6 rounded-md"
          >
            <Crosshair className="h-3.5 w-3.5 text-[#ff3b9a]" />
          </Button>
          <Button
            size="icon"
            variant="secondary"
            id="hud-fit-btn"
            onClick={onFitAll}
            title="Fit entire route"
            aria-label="Fit entire route"
            className="h-6 w-6 rounded-md"
          >
            <Maximize2 className="h-3.5 w-3.5 text-[#00d4ff]" />
          </Button>
          <Button
            size="icon"
            variant={showUpcomingList ? 'cyan' : 'secondary'}
            id="hud-list-btn"
            onClick={() => {
              if (collapsed) {
                setCollapsed(false);
                setShowUpcomingList(true);
              } else {
                setShowUpcomingList((v) => !v);
              }
            }}
            title="Upcoming stops"
            aria-label="Upcoming stops"
            aria-pressed={showUpcomingList}
            className="h-6 w-6 rounded-md"
          >
            <List className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon"
            variant="secondary"
            id="hud-collapse-btn"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? 'Expand' : 'Minimize'}
            aria-label={collapsed ? 'Expand' : 'Minimize'}
            className="h-6 w-6 rounded-md"
          >
            {collapsed ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </Button>
          <Button
            size="icon"
            variant="secondary"
            id="hud-exit-btn"
            onClick={onExitRoute}
            title="Exit Route"
            aria-label="Exit Route"
            className="h-6 w-6 rounded-md hover:border-[#ff5a6e] hover:text-[#ff98a5]"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-3">
          {!route.ordered && (
            <div className="mb-2 space-y-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#a89bc0]">
                  Vehicle
                </span>
                <TravelModeSelector
                  mode={travelMode}
                  resolvedVehicle={route.resolvedVehicle}
                  onChange={onChangeTravelMode}
                  compact
                  idPrefix="hud-travel-mode"
                />
              </div>
              <div
                aria-label="Route segment legend"
                className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/[0.06] pt-1 text-[10px] font-medium text-[#b9add0]"
              >
                {activeModesSet.has('road') && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-[2.5px] w-3.5 rounded-full bg-[#ff4fa3]" />
                    Road
                  </span>
                )}
                {activeModesSet.has('offroad') && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0 w-3.5 border-t-[2.5px] border-dashed border-[#f59e0b]" />
                    {route.resolvedVehicle === 'boat' ? 'Shore / Foot' : 'Off-road / Foot'}
                  </span>
                )}
                {activeModesSet.has('water') && (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={`h-0 w-3.5 border-t-[2.5px] border-[#00d4ff] ${
                        route.resolvedVehicle === 'boat' ? 'border-solid' : 'border-dashed'
                      }`}
                    />
                    {route.resolvedVehicle === 'boat' ? 'Boat' : 'Boat transfer'}
                  </span>
                )}
                {activeModesSet.has('air') && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0 w-3.5 border-t-[2.5px] border-dashed border-[#c084fc]" />
                    Heli
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="mb-2.5 flex items-start gap-2.5">
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex flex-wrap items-center gap-1.5">
                <Badge variant="default" className="gap-1.5">
                  <CategoryIconBadge
                    icon={m.icon}
                    color={catColor}
                    size="xs"
                  />
                  <span>{cat?.name || m.categoryKey}</span>
                </Badge>
                <Badge variant="default">{m.regionName}</Badge>
              </div>

              <h4 className="mb-0.5 text-[14.5px] font-bold text-[#f3effa]">
                {formatStopLabel(route.currentIndex + 1, m.name)}
              </h4>

              <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#2ee59d]">
                <Navigation className="h-3 w-3 shrink-0" />
                <span>{legInfo}</span>
                {showWaterCrossing && (
                  <>
                    <Badge variant="cyan" className="text-[10px]">
                      <Ship className="h-3 w-3" /> Boat crossing
                    </Badge>
                    <button
                      type="button"
                      onClick={() => onChangeTravelMode('heli')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#c084fc]/45 bg-[#c084fc]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#e9d5ff] transition-colors hover:bg-[#c084fc]/25"
                      title="Recalculate remaining route by Helicopter"
                    >
                      <Plane className="h-2.5 w-2.5" /> Try Heli
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeTravelMode('boat')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#00d4ff]/45 bg-[#00d4ff]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#7cebff] transition-colors hover:bg-[#00d4ff]/25"
                      title="Recalculate remaining route by Boat"
                    >
                      <Ship className="h-2.5 w-2.5" /> Try Boat
                    </button>
                  </>
                )}
                {showOffroad && (
                  <Badge
                    variant="gold"
                    className="border-[#f59e0b]/45 bg-[#f59e0b]/15 text-[10px] text-[#fbbf24]"
                  >
                    <Footprints className="h-3 w-3" />{' '}
                    {route.resolvedVehicle === 'boat'
                      ? 'Shore / On foot'
                      : 'Off-road / Foot'}
                  </Badge>
                )}
                {showShorterByHeli && (
                  <Badge variant="gold" className="text-[10px]">
                    Shorter by Heli
                  </Badge>
                )}
              </div>

              {cleanDesc && (
                <p className="mb-1.5 rounded-r-md border-l-2 border-[#00d4ff] bg-white/[0.04] px-2 py-1 text-xs leading-relaxed text-[#f3effa]">
                  {cleanDesc}
                </p>
              )}

              {cleanHint && cleanHint !== cleanDesc && (
                <p className="mb-1 flex items-start gap-1 text-[11.5px] text-[#a89bc0]">
                  <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ffd166]" />
                  <span>{cleanHint}</span>
                </p>
              )}

              {gangIntel && (
                <div className="mt-1.5 overflow-hidden rounded-lg border border-[#ffd166]/35 bg-[#ffd166]/[0.06]">
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#ffd166]">
                      <Lock className="h-3 w-3 shrink-0" />
                      <span>
                        Key Valuables ({gangIntel.valuables.length})
                        {gangIntel.safeCodeIsNumeric || gangIntel.doorCode
                          ? ' & Code'
                          : ''}
                      </span>
                    </span>
                    <button
                      type="button"
                      id="hud-intel-toggle"
                      onClick={() => setRevealIntel((v) => !v)}
                      aria-expanded={revealIntel}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#ffd166]/45 bg-[#ffd166]/12 px-2 py-0.5 text-[10.5px] font-bold text-[#ffd166] transition-colors hover:bg-[#ffd166]/22"
                    >
                      {revealIntel ? (
                        <>
                          <EyeOff className="h-3 w-3" /> Hide
                        </>
                      ) : (
                        <>
                          <Eye className="h-3 w-3" /> Reveal
                        </>
                      )}
                    </button>
                  </div>

                  {revealIntel && (
                    <div className="max-h-44 space-y-1.5 overflow-y-auto border-t border-white/10 bg-[#0f0a18]/75 px-2.5 py-2 text-[11px] vice-scroll">
                      {gangIntel.safeCode && (
                        <div className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#a89bc0]">
                              <KeyRound className="h-3 w-3 text-[#ffd166]" />
                              Safe Code
                            </span>
                            {gangIntel.safeCodeIsNumeric ? (
                              <button
                                type="button"
                                onClick={() => setRevealSafeCode((v) => !v)}
                                aria-expanded={revealSafeCode}
                                className={`cursor-pointer rounded border px-1.5 py-0.5 font-mono text-[10.5px] font-bold transition-colors ${
                                  revealSafeCode
                                    ? 'border-[#ffd166]/60 bg-[#ffd166]/20 tracking-widest text-[#fff3c4]'
                                    : 'border-dashed border-[#ffd166]/50 bg-[#ffd166]/10 text-[#ffd166] hover:bg-[#ffd166]/20'
                                }`}
                              >
                                {revealSafeCode
                                  ? gangIntel.safeCode
                                  : '•••• Reveal'}
                              </button>
                            ) : (
                              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10.5px] font-semibold text-[#f3effa]">
                                {gangIntel.safeCode}
                              </span>
                            )}
                          </div>
                          {gangIntel.safeCodeHint && (
                            <p className="mt-0.5 text-[10px] leading-snug text-[#a89bc0]">
                              {gangIntel.safeCodeHint}
                            </p>
                          )}
                        </div>
                      )}

                      {gangIntel.doorCode && (
                        <div className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#a89bc0]">
                              <KeyRound className="h-3 w-3 text-[#ffd166]" />
                              Door Code
                            </span>
                            <button
                              type="button"
                              onClick={() => setRevealDoorCode((v) => !v)}
                              aria-expanded={revealDoorCode}
                              className={`cursor-pointer rounded border px-1.5 py-0.5 font-mono text-[10.5px] font-bold transition-colors ${
                                revealDoorCode
                                  ? 'border-[#ffd166]/60 bg-[#ffd166]/20 tracking-widest text-[#fff3c4]'
                                  : 'border-dashed border-[#ffd166]/50 bg-[#ffd166]/10 text-[#ffd166] hover:bg-[#ffd166]/20'
                              }`}
                            >
                              {revealDoorCode
                                ? gangIntel.doorCode
                                : '•••• Reveal'}
                            </button>
                          </div>
                          {gangIntel.doorCodeHint && (
                            <p className="mt-0.5 text-[10px] leading-snug text-[#a89bc0]">
                              {gangIntel.doorCodeHint}
                            </p>
                          )}
                        </div>
                      )}

                      <ul className="space-y-1">
                        {gangIntel.valuables.map((item) => (
                          <li
                            key={item.name}
                            className="flex items-start gap-1.5 leading-snug"
                          >
                            <span aria-hidden="true" className="shrink-0">
                              {item.kind === 'safe'
                                ? '🔐'
                                : item.kind === 'weapon'
                                  ? '🔫'
                                  : item.kind === 'watch'
                                    ? '⌚'
                                    : item.kind === 'vehicle'
                                      ? '🚗'
                                      : '💰'}
                            </span>
                            <div className="min-w-0">
                              <strong className="block text-[#f3effa]">
                                {item.name}
                              </strong>
                              <span className="block text-[10.5px] text-[#a89bc0]">
                                {item.location}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {reqProgress && (
                <Badge variant="cyan" className="mt-1">
                  {reqProgress.title}:{' '}
                  <strong>
                    {reqProgress.current}/{reqProgress.target}
                  </strong>
                </Badge>
              )}
            </div>

            {m.screenshotUrl && (
              <button
                type="button"
                onClick={() =>
                  onOpenScreenshot(
                    m.screenshotUrl!,
                    formatStopLabel(route.currentIndex + 1, m.name)
                  )
                }
                title="Enlarge location image"
                className="h-[60px] w-[84px] shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[#3a2d4f] bg-black transition-transform hover:scale-[1.03]"
              >
                <img
                  src={m.screenshotUrl}
                  alt={m.name}
                  className="h-full w-full object-cover"
                />
              </button>
            )}
          </div>

          <div className="flex flex-nowrap items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              id="hud-prev-btn"
              disabled={route.currentIndex === 0}
              onClick={onPrev}
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </Button>
            <Button
              size="sm"
              id="hud-complete-btn"
              onClick={onCompleteAndNext}
              title={
                done ? 'Next Stop (Space)' : 'Complete & Next (Space)'
              }
              className="flex-1"
            >
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              {done ? 'Next Stop' : 'Complete & Next'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              id="hud-skip-btn"
              disabled={route.currentIndex >= route.stops.length - 1}
              onClick={onSkipNext}
            >
              Skip <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          {showUpcomingList && (
            <ol className="mt-2 max-h-[120px] space-y-0.5 overflow-y-auto border-t border-white/10 pt-2 vice-scroll">
              {upcomingStops.map((s) => {
                const sDone = isMarkerCompleted(state, s.marker, data);
                const isCur = s.index === route.currentIndex;
                return (
                  <li key={s.markerId}>
                    <button
                      type="button"
                      onClick={() => onJumpToStop(s.index)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-xs transition-colors ${
                        isCur
                          ? 'bg-[#ff3b9a]/20 font-bold text-[#f3effa]'
                          : sDone
                            ? 'text-[#a89bc0] line-through opacity-55'
                            : 'text-[#d8d0e8] hover:bg-[#221833]'
                      }`}
                    >
                      <span className="truncate">
                        {formatStopLabel(s.index + 1, s.marker.name)}
                      </span>
                      <span className="shrink-0 text-[11px] text-[#a89bc0]">
                        {s.marker.regionName}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
      </div>
    </section>
  );
}
