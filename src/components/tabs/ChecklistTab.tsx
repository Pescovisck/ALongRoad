import { useState } from 'react';
import {
  Check,
  ChevronDown,
  Eye,
  Play,
  Unlock,
} from 'lucide-react';
import {
  CHECKLIST_REQUIREMENTS,
  STORY_CHAPTER_NAMES,
  STORY_MISSIONS,
  VIDEO_GAME_ITEMS,
} from '../../data/checklistData';
import type {
  AppState,
  ChecklistRequirementDef,
  LoadedMapData,
  ProgressSnapshot,
} from '../../types';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
import { ProgressBar } from '../ui/progress';

function formatReqValue(
  val: number,
  unit: 'count' | 'sets' | 'currency'
): string {
  return unit === 'currency' ? `$${val.toLocaleString()}` : String(val);
}

export function ChecklistTab({
  state,
  data,
  snap,
  onToggleMission,
  onToggleChapter,
  onToggleVideoGame,
  onSetManualCount,
  onStartRequirementRoute,
  onFocusCategoriesOnMap,
}: {
  state: AppState;
  data: LoadedMapData | null;
  snap: ProgressSnapshot;
  onToggleMission: (missionId: string) => void;
  onToggleChapter: (chapter: number, markComplete: boolean) => void;
  onToggleVideoGame: (vgId: string) => void;
  onSetManualCount: (reqId: string, val: number) => void;
  onStartRequirementRoute: (reqId: string) => void;
  onFocusCategoriesOnMap: (catKeys: string[]) => void;
}) {
  const [expandedChapters, setExpandedChapters] = useState<
    Record<number, boolean>
  >({});
  const [showCardSetBreakdown, setShowCardSetBreakdown] = useState(false);

  const toggleChapterOpen = (ch: number) => {
    setExpandedChapters((prev) => ({ ...prev, [ch]: !prev[ch] }));
  };

  const renderReqCard = (def: ChecklistRequirementDef) => {
    const rp = snap.requirements.get(def.id);
    const cur = rp ? rp.current : 0;
    const pct = rp ? rp.percentOf100 : 0;
    const isDone = rp ? rp.isComplete : false;
    const ratio = Math.min(100, (cur / def.target) * 100);
    const mapCats = def.focusCategoryKeys?.length
      ? def.focusCategoryKeys
      : def.categoryKeys;

    const manualVal = state.manualCounts[def.id] || 0;
    const maxVal = def.manualMax ?? def.target;
    const step = def.unit === 'currency' ? 5000 : 1;

    return (
      <div
        key={def.id}
        className={`rounded-xl border p-2.5 transition-colors ${
          isDone
            ? 'border-[#2ee59d]/40 bg-[#1e172c]'
            : 'border-[#36284c] bg-[#211732]'
        }`}
      >
        <div className="mb-1.5 flex items-start justify-between gap-2">
          <span className="text-[12.5px] font-semibold leading-snug text-[#f3effa]">
            {isDone ? '✓ ' : ''}
            {def.title}
          </span>
          <span className="shrink-0 text-[11.5px] font-semibold text-[#00d4ff]">
            {pct.toFixed(1)} / {def.weight}%
          </span>
        </div>

        <div className="mb-1.5 flex items-center gap-2">
          <ProgressBar
            value={ratio}
            barClassName={isDone ? 'bg-none bg-[#2ee59d]' : undefined}
          />
          <span className="shrink-0 text-[11.5px] font-medium text-[#a89bc0]">
            {formatReqValue(cur, def.unit)} /{' '}
            {formatReqValue(def.target, def.unit)}
          </span>
        </div>

        <p className="mb-2 text-[11.5px] leading-relaxed text-[#a89bc0]">
          {def.tip}
        </p>

        {def.syncMode === 'video_games' && (
          <div className="mb-2 space-y-1.5 rounded-lg border border-[#36284c] bg-[#171122] p-2">
            {VIDEO_GAME_ITEMS.map((v) => {
              const checked = Boolean(state.completedVideoGames[v.id]);
              return (
                <label
                  key={v.id}
                  className="flex cursor-pointer items-center gap-2 text-xs text-[#f3effa]"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => onToggleVideoGame(v.id)}
                  />
                  <span className={checked ? 'text-[#a89bc0] line-through' : ''}>
                    {v.name}
                  </span>
                </label>
              );
            })}
          </div>
        )}

        {def.syncMode === 'card_sets' && (
          <div className="mb-2 space-y-1.5">
            <div className="flex flex-col items-start gap-1.5">
              <span className="text-[11px] text-[#a89bc0]">
                Recommended to skip (largest 3):{' '}
                {snap.cardSets
                  .filter((s) => s.recommendedSkip)
                  .map((s) => s.name)
                  .join(', ')}
              </span>
              <Button
                size="xs"
                variant="secondary"
                id="toggle-card-sets-btn"
                onClick={() => setShowCardSetBreakdown((v) => !v)}
              >
                {showCardSetBreakdown ? 'Hide 18 Sets ▲' : 'Show 18 Sets ▼'}
              </Button>
            </div>

            {showCardSetBreakdown && (
              <div className="space-y-1 rounded-lg border border-[#36284c] bg-[#171122] p-2">
                {snap.cardSets.map((s) => (
                  <div
                    key={s.categoryKey}
                    className={`flex justify-between text-[11.5px] ${
                      s.isComplete
                        ? 'text-[#2ee59d]'
                        : s.recommendedSkip
                          ? 'text-[#a89bc0]'
                          : 'text-[#f3effa]'
                    }`}
                  >
                    <span>
                      {s.name}{' '}
                      {s.recommendedSkip && (
                        <em className="text-[#ffd166]/80">(Skip)</em>
                      )}
                    </span>
                    <span className="font-semibold">
                      {s.completed}/{s.total}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {def.manualLabel !== undefined && (
          <div className="mb-2 rounded-lg border border-[#36284c] bg-[#171122] p-2">
            <label className="mb-1.5 block text-[11px] text-[#a89bc0]">
              {def.manualLabel}:
            </label>
            <div className="mb-1.5 flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                max={maxVal}
                step={step}
                value={manualVal}
                onChange={(e) =>
                  onSetManualCount(
                    def.id,
                    Math.min(maxVal, Math.max(0, Number(e.target.value) || 0))
                  )
                }
                className="h-7 w-24 rounded-md border border-[#3a2d4f] bg-[#110c19] px-2 text-xs text-[#f3effa] focus:border-[#ff3b9a] focus:outline-none"
              />
              <Button
                size="xs"
                variant="secondary"
                onClick={() => onSetManualCount(def.id, maxVal)}
              >
                Max
              </Button>
            </div>
            {(def.quickIncrements?.length ?? 0) > 0 && (
              <div className="flex flex-wrap gap-1">
                {def.quickIncrements!.map((inc) => (
                  <Button
                    key={inc}
                    size="xs"
                    variant="secondary"
                    onClick={() =>
                      onSetManualCount(def.id, Math.min(maxVal, manualVal + inc))
                    }
                  >
                    +{formatReqValue(inc, def.unit)}
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}

        {(def.categoryKeys.length > 0 || mapCats.length > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {def.categoryKeys.length > 0 && (
              <Button
                size="xs"
                disabled={!data || isDone}
                onClick={() => onStartRequirementRoute(def.id)}
              >
                {isDone ? (
                  <>
                    <Check className="h-3 w-3" /> Complete
                  </>
                ) : (
                  <>
                    <Play className="h-2.5 w-2.5 fill-current" /> Route
                    Remaining
                  </>
                )}
              </Button>
            )}
            {mapCats.length > 0 && (
              <Button
                size="xs"
                variant="secondary"
                disabled={!data}
                onClick={() => onFocusCategoriesOnMap(mapCats)}
              >
                <Eye className="h-3 w-3" /> Show on Map
              </Button>
            )}
          </div>
        )}
      </div>
    );
  };

  const tasksReqs = CHECKLIST_REQUIREMENTS.filter((r) => r.section === 'tasks');
  const exploreReqs = CHECKLIST_REQUIREMENTS.filter(
    (r) => r.section === 'exploration'
  );
  const discoveryReqs = CHECKLIST_REQUIREMENTS.filter(
    (r) => r.section === 'discovery'
  );

  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <div className="flex items-baseline justify-between border-b border-[#36284c] pb-1">
          <h3 className="text-[13.5px] font-bold text-[#f3effa]">
            Main Story (50%)
          </h3>
          <span className="text-[11.5px] font-semibold text-[#00d4ff]">
            {snap.storyCompletedCount}/{snap.storyTotalCount} missions (
            {snap.storyPercent.toFixed(1)}%)
          </span>
        </div>

        {[1, 2, 3, 4, 5].map((ch) => {
          const missions = STORY_MISSIONS.filter((m) => m.chapter === ch);
          const doneCount = missions.filter(
            (m) => state.completedMissions[m.id]
          ).length;
          const allDone = doneCount === missions.length;
          const isOpen = Boolean(expandedChapters[ch]);

          return (
            <div
              key={ch}
              className={`rounded-xl border ${
                allDone
                  ? 'border-[#2ee59d]/40 bg-[#1e172c]'
                  : 'border-[#36284c] bg-[#211732]'
              }`}
            >
              <button
                type="button"
                onClick={() => toggleChapterOpen(ch)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left"
                aria-expanded={isOpen}
              >
                <span className="text-[12.5px] font-semibold leading-snug text-[#f3effa]">
                  {STORY_CHAPTER_NAMES[ch]}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Badge variant={allDone ? 'success' : 'default'}>
                    {doneCount}/{missions.length}
                  </Badge>
                  <ChevronDown
                    className={`h-4 w-4 text-[#a89bc0] transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              {isOpen && (
                <div className="border-t border-white/5 px-3 pb-2.5 pt-2">
                  <div className="mb-2">
                    <Button
                      size="xs"
                      variant="secondary"
                      onClick={() => onToggleChapter(ch, !allDone)}
                    >
                      {allDone ? 'Uncheck Chapter' : `✓ Complete All Ch.${ch}`}
                    </Button>
                  </div>
                  <ul className="space-y-1.5">
                    {missions.map((m) => {
                      const checked = Boolean(state.completedMissions[m.id]);
                      return (
                        <li key={m.id}>
                          <label className="flex cursor-pointer items-center gap-2 text-xs">
                            <Checkbox
                              checked={checked}
                              onCheckedChange={() => onToggleMission(m.id)}
                            />
                            <span className="w-6 shrink-0 text-[#a89bc0]">
                              {m.number}.
                            </span>
                            <span
                              className={
                                checked
                                  ? 'text-[#a89bc0] line-through'
                                  : 'text-[#f3effa]'
                              }
                            >
                              {m.name}
                            </span>
                          </label>
                          {m.unlockNote && (
                            <div className="ml-6 mt-0.5 flex items-start gap-1.5 text-[10.5px] text-[#ffd166]">
                              <Unlock className="mt-0.5 h-3 w-3 shrink-0" />
                              <span>{m.unlockNote}</span>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </section>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between border-b border-[#36284c] pb-1">
          <h3 className="text-[13.5px] font-bold text-[#f3effa]">
            Tasks &amp; Robberies (27%)
          </h3>
          <span className="text-[11.5px] font-semibold text-[#00d4ff]">
            {snap.tasksPercent.toFixed(1)} / 27%
          </span>
        </div>
        {tasksReqs.map(renderReqCard)}
      </section>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between border-b border-[#36284c] pb-1">
          <h3 className="text-[13.5px] font-bold text-[#f3effa]">
            Exploration &amp; Activities (20%)
          </h3>
          <span className="text-[11.5px] font-semibold text-[#00d4ff]">
            {snap.explorationPercent.toFixed(1)} / 20%
          </span>
        </div>
        {exploreReqs.map(renderReqCard)}
      </section>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between border-b border-[#36284c] pb-1">
          <h3 className="text-[13.5px] font-bold text-[#f3effa]">
            Discovery (3%)
          </h3>
          <span className="text-[11.5px] font-semibold text-[#00d4ff]">
            {snap.discoveryPercent.toFixed(1)} / 3%
          </span>
        </div>
        {discoveryReqs.map(renderReqCard)}
      </section>
    </div>
  );
}
