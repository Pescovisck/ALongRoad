import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Circle,
  Compass,
  Eye,
  ListChecks,
  MapPin,
  Play,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { SWEEP_ZONES } from '../../config/mapConfig';
import { GUIDE_PHASES } from '../../data/checklistData';
import type {
  ActiveRoute,
  AppState,
  GuideStepDef,
  LoadedMapData,
  ProgressSnapshot,
  TravelMode,
  ZoneId,
} from '../../types';
import { CardActionBar } from '../CardActionBar';
import { TravelModeSelector } from '../TravelModeSelector';
import { getBorderBeamGradient } from '../magic/BorderBeam';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

function formatReqValue(
  val: number,
  unit: 'count' | 'sets' | 'currency'
): string {
  return unit === 'currency' ? `$${val.toLocaleString()}` : String(val);
}

function isStepDone(step: GuideStepDef, snap: ProgressSnapshot): boolean {
  if (step.id === 'p1_story') {
    return snap.storyCompletedCount >= snap.storyTotalCount;
  }
  if (step.requirementIds.length === 0) return false;
  return step.requirementIds.every((id) => snap.requirements.get(id)?.isComplete);
}

export function RouteTab({
  state,
  data,
  snap,
  activeRoute,
  pickingStart,
  onStartPickStart,
  onCancelPickStart,
  onStartStepRoute,
  onFilterStepMap,
  onStartRegionalSweep,
  onStartSampleSecret,
  onClearCustomStart,
  onChangeTravelMode,
  onJumpToChecklist,
}: {
  state: AppState;
  data: LoadedMapData | null;
  snap: ProgressSnapshot;
  activeRoute: ActiveRoute | null;
  pickingStart: boolean;
  onStartPickStart: () => void;
  onCancelPickStart: () => void;
  onStartStepRoute: (step: GuideStepDef) => void;
  onFilterStepMap: (step: GuideStepDef) => void;
  onStartRegionalSweep: (zoneId: ZoneId) => void;
  onStartSampleSecret: () => void;
  onClearCustomStart: () => void;
  onChangeTravelMode: (mode: TravelMode) => void;
  onJumpToChecklist: () => void;
}) {
  const [expandedPhases, setExpandedPhases] = useState<Record<string, boolean>>({
    phase_1: true,
    phase_2: true,
    phase_5: true,
  });
  const [sweepsOpen, setSweepsOpen] = useState(false);
  const [tryBannerDismissed, setTryBannerDismissed] = useState(false);
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);

  const togglePhase = (phaseId: string) => {
    setExpandedPhases((prev) => ({ ...prev, [phaseId]: !prev[phaseId] }));
  };

  let nextRec: { phaseTitle: string; step: GuideStepDef } | null = null;
  let selectedStep: GuideStepDef | null = null;
  for (const phase of GUIDE_PHASES) {
    for (const step of phase.steps) {
      if (!nextRec && !isStepDone(step, snap)) {
        nextRec = { phaseTitle: phase.title, step };
      }
      if (selectedStepId && step.id === selectedStepId) {
        selectedStep = step;
      }
    }
  }

  const launchPrimaryAction = (step: GuideStepDef) => {
    const done = isStepDone(step, snap);
    if (step.routeKind !== 'none') {
      if (!done && data) onStartStepRoute(step);
      return;
    }
    if (step.requirementIds.length > 0 || Boolean(step.categoryKeys?.length)) {
      if (data) onFilterStepMap(step);
      return;
    }
    onJumpToChecklist();
  };

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex-1 space-y-3 pb-6">
        <div
          id="route-start-bar"
          className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11.5px] ${
            pickingStart
              ? 'border-[#00d4ff]/60 bg-[#00d4ff]/12'
              : state.settings.customStart
                ? 'border-[#2ee59d]/40 bg-[#2ee59d]/10'
                : 'border-[#36284c] bg-[#1c142a]'
          }`}
        >
          <span
            className={`flex min-w-0 items-center gap-1.5 ${
              pickingStart
                ? 'text-[#5ce1ff]'
                : state.settings.customStart
                  ? 'text-[#2ee59d]'
                  : 'text-[#a89bc0]'
            }`}
          >
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate font-medium">
              {pickingStart
                ? 'Click anywhere on map…'
                : state.settings.customStart
                  ? `Start: (${Math.round(state.settings.customStart.x)}, ${Math.round(state.settings.customStart.y)})`
                  : 'Route Start: Auto'}
            </span>
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            {pickingStart ? (
              <Button
                size="xs"
                variant="cyan"
                id="route-set-start-btn"
                onClick={onCancelPickStart}
              >
                Cancel
              </Button>
            ) : (
              <Button
                size="xs"
                variant="secondary"
                id="route-set-start-btn"
                onClick={onStartPickStart}
              >
                {state.settings.customStart ? 'Move' : 'Set Start on Map'}
              </Button>
            )}
            {state.settings.customStart && !pickingStart && (
              <button
                type="button"
                id="route-reset-start-btn"
                onClick={onClearCustomStart}
                className="inline-flex cursor-pointer items-center gap-0.5 text-[11px] font-semibold text-[#00d4ff] hover:underline"
              >
                <X className="h-3 w-3" /> Reset
              </button>
            )}
          </div>
        </div>

        <div
          id="route-vehicle-bar"
          className="space-y-1.5 rounded-lg border border-[#36284c] bg-[#1c142a] p-2"
        >
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[#f3effa]">Vehicle Routing</span>
            <span className="truncate text-[#a89bc0]">
              Auto picks Car / Boat / Heli per route
            </span>
          </div>
          <TravelModeSelector
            mode={state.settings.travelMode}
            resolvedVehicle={activeRoute?.resolvedVehicle}
            onChange={onChangeTravelMode}
            idPrefix="travel-mode"
          />
        </div>

        {snap.totalPercent === 0 && !tryBannerDismissed && (
          <div
            id="try-live-route-card"
            className="rounded-xl border border-[#00d4ff]/35 bg-[#171c2c] p-2.5"
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5ce1ff]">
                New here? Try a live route
              </span>
              <button
                type="button"
                onClick={() => setTryBannerDismissed(true)}
                aria-label="Dismiss quick start"
                className="cursor-pointer text-[#a89bc0] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mb-2 text-[11px] leading-snug text-[#b8abd0]">
              Preview how turn-by-turn stops, map lines, and ordered Easter egg
              guides work right away:
            </p>
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="xs"
                variant="cyan"
                disabled={!data}
                onClick={() => onStartRegionalSweep('vice_metro')}
              >
                <Compass className="h-3 w-3" />
                Vice City Sweep
              </Button>
              <Button
                size="xs"
                variant="secondary"
                disabled={!data}
                onClick={onStartSampleSecret}
              >
                <Sparkles className="h-3 w-3 text-[#e879f9]" />
                Vice City Portal (Easter Egg)
              </Button>
            </div>
          </div>
        )}

        {nextRec ? (
          <section
            className="border-beam-frame rounded-xl p-[2px] shadow-lg"
            style={{ backgroundImage: getBorderBeamGradient('pink') }}
          >
            <div className="rounded-[10px] bg-[#181124] bg-gradient-to-br from-[#ff3b9a]/15 via-[#1f152e] to-[#00d4ff]/10 p-3">
              <div className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#ffd166]">
                Next Recommended Step
              </div>
              <h2 className="text-[14.5px] font-bold leading-snug text-[#f3effa]">
                {nextRec.step.title}
              </h2>
              <p className="mt-0.5 text-[11.5px] font-semibold text-[#00d4ff]">
                {nextRec.phaseTitle} • {nextRec.step.estPercentGain}
              </p>
              <p className="mt-1.5 mb-2.5 text-xs leading-relaxed text-[#b8abd0]">
                {nextRec.step.tip}
              </p>
              <div className="flex flex-wrap gap-2">
                {nextRec.step.routeKind !== 'none' ? (
                  <Button
                    size="sm"
                    disabled={!data}
                    onClick={() => onStartStepRoute(nextRec.step)}
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Start Fastest Route
                  </Button>
                ) : (
                  <Button size="sm" onClick={onJumpToChecklist}>
                    <ListChecks className="h-3.5 w-3.5" />
                    Track in Checklist
                  </Button>
                )}
                {(nextRec.step.requirementIds.length > 0 ||
                  Boolean(nextRec.step.categoryKeys?.length)) && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!data}
                    onClick={() => onFilterStepMap(nextRec.step)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Show on Map
                  </Button>
                )}
              </div>
            </div>
          </section>
        ) : (
          <section className="relative overflow-hidden rounded-xl border border-[#2ee59d]/50 bg-[#2ee59d]/12 p-3">
            <div className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#2ee59d]">
              100.0% Complete
            </div>
            <h2 className="flex items-center gap-1.5 text-[15px] font-bold text-[#f3effa]">
              <Trophy className="h-4 w-4 text-[#ffd166]" />
              &quot;A Long Road&quot; Unlocked!
            </h2>
            <p className="mt-1 text-xs text-[#b8abd0]">
              Every official GTA VI 100% completion requirement is marked
              complete.
            </p>
          </section>
        )}

        <section
          id="quick-regional-sweeps-card"
          className="rounded-xl border border-[#36284c] bg-[#211732]"
        >
          <button
            type="button"
            onClick={() => setSweepsOpen((v) => !v)}
            aria-expanded={sweepsOpen}
            className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left"
          >
            <span className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-bold text-[#f3effa]">
              <Compass className="h-3.5 w-3.5 shrink-0 text-[#00d4ff]" />
              <span className="truncate">Quick Regional Ground Sweeps</span>
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              <Badge variant="cyan">4 regions</Badge>
              <ChevronDown
                className={`h-4 w-4 text-[#a89bc0] transition-transform ${
                  sweepsOpen ? 'rotate-180' : ''
                }`}
              />
            </div>
          </button>

          {sweepsOpen && (
            <div className="border-t border-white/5 px-3 pb-3 pt-2">
              <p className="mb-2 text-[11.5px] text-[#a89bc0]">
                Combines remaining Cards (15 fastest sets), Flamingos, Hoops,
                WAiNK, Magazines &amp; Styles into 1 loop per region:
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {SWEEP_ZONES.map((z) => (
                  <Button
                    key={z.id}
                    size="sm"
                    variant="secondary"
                    disabled={!data}
                    onClick={() => onStartRegionalSweep(z.id)}
                    className="w-full justify-start"
                  >
                    <Compass className="h-3.5 w-3.5 shrink-0 text-[#00d4ff]" />
                    <span className="truncate">{z.name}</span>
                  </Button>
                ))}
              </div>
            </div>
          )}
        </section>

        <div className="space-y-2">
          {GUIDE_PHASES.map((phase) => {
            const isOpen = Boolean(expandedPhases[phase.id]);
            const doneSteps = phase.steps.filter((s) =>
              isStepDone(s, snap)
            ).length;
            const allDone = doneSteps === phase.steps.length;

            return (
              <div
                key={phase.id}
                className={`rounded-xl border transition-colors ${
                  allDone
                    ? 'border-[#2ee59d]/40 bg-[#1e172c]'
                    : 'border-[#36284c] bg-[#211732]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => togglePhase(phase.id)}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-left"
                  aria-expanded={isOpen}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[10.5px] font-bold text-[#00d4ff]">
                      {phase.pctRange}
                    </div>
                    <div className="text-[13px] font-semibold leading-snug text-[#f3effa]">
                      {phase.title}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge variant={allDone ? 'success' : 'default'}>
                      {doneSteps}/{phase.steps.length}
                    </Badge>
                    <ChevronDown
                      className={`h-4 w-4 text-[#a89bc0] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-white/5 px-3 pb-3 pt-2">
                    <p className="mb-2.5 text-xs text-[#a89bc0]">
                      {phase.summary}
                    </p>
                    <div className="space-y-2">
                      {phase.steps.map((step) => {
                        const done = isStepDone(step, snap);
                        const isSelected = selectedStepId === step.id;
                        const isActiveStep =
                          Boolean(activeRoute) &&
                          ((step.zoneId &&
                            activeRoute?.id === `sweep_${step.zoneId}`) ||
                            activeRoute?.title.includes(step.title));

                        return (
                          <div
                            key={step.id}
                            role="button"
                            tabIndex={0}
                            aria-pressed={isSelected}
                            onClick={() =>
                              setSelectedStepId((prev) =>
                                prev === step.id ? null : step.id
                              )
                            }
                            onDoubleClick={() => launchPrimaryAction(step)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedStepId((prev) =>
                                  prev === step.id ? null : step.id
                                );
                              }
                            }}
                            className={`cursor-pointer rounded-lg border p-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff3b9a] ${
                              isSelected
                                ? 'border-[#ff3b9a] bg-[#2a1a3d] shadow-[0_0_0_1px_rgba(255,59,154,0.35)]'
                                : isActiveStep
                                  ? 'border-[#00d4ff]/70 bg-[#192033]'
                                  : done
                                    ? 'border-[#2ee59d]/30 bg-[#191224] opacity-75 hover:border-[#2ee59d]/60'
                                    : 'border-[#36284c] bg-[#181124] hover:border-[#534272] hover:bg-[#1f1630]'
                            }`}
                          >
                            <div className="flex items-start gap-2">
                              {done ? (
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2ee59d]" />
                              ) : (
                                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#6e5f8a]" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="text-[12.5px] font-semibold leading-snug text-[#f3effa]">
                                  {step.title}
                                </div>
                                <div className="text-[11px] text-[#a89bc0]">
                                  {step.subtitle}
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                {isActiveStep && (
                                  <Badge variant="pink">Active</Badge>
                                )}
                                <Badge variant="cyan">
                                  {step.estPercentGain}
                                </Badge>
                              </div>
                            </div>

                            {step.requirementIds.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {step.requirementIds.map((rid) => {
                                  const rp = snap.requirements.get(rid);
                                  if (!rp) return null;
                                  return (
                                    <Badge
                                      key={rid}
                                      variant={
                                        rp.isComplete ? 'success' : 'default'
                                      }
                                    >
                                      {rp.def.title.replace(
                                        / Completed| Found| Scanned| Destroyed| Won/g,
                                        ''
                                      )}
                                      :{' '}
                                      <strong>
                                        {formatReqValue(
                                          rp.current,
                                          rp.def.unit
                                        )}
                                        /
                                        {formatReqValue(rp.target, rp.def.unit)}
                                      </strong>
                                    </Badge>
                                  );
                                })}
                              </div>
                            )}

                            <p className="mt-2 text-[11.5px] leading-relaxed text-[#a89bc0]">
                              {step.tip}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {selectedStep && (
        <CardActionBar
          title={selectedStep.title}
          subtitle={selectedStep.subtitle}
          onClose={() => setSelectedStepId(null)}
        >
          {selectedStep.routeKind !== 'none' && (
            <Button
              size="sm"
              disabled={!data || isStepDone(selectedStep, snap)}
              onClick={() => onStartStepRoute(selectedStep!)}
              className="flex-1"
            >
              {isStepDone(selectedStep, snap) ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Done
                </>
              ) : (
                <>
                  <Play className="h-3 w-3 fill-current" /> Start Route
                </>
              )}
            </Button>
          )}
          {selectedStep.requirementIds.length > 0 ||
          Boolean(selectedStep.categoryKeys?.length) ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={!data}
              onClick={() => onFilterStepMap(selectedStep!)}
              className={selectedStep.routeKind === 'none' ? 'flex-1' : ''}
            >
              <Eye className="h-3.5 w-3.5" /> Filter Map
            </Button>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              onClick={onJumpToChecklist}
              className="flex-1"
            >
              <ListChecks className="h-3.5 w-3.5" /> Open Checklist
            </Button>
          )}
        </CardActionBar>
      )}
    </div>
  );
}
