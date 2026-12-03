import { useState, type MouseEvent } from 'react';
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
import { CardActionBar } from '../CardActionBar';
import { ChecklistCounter } from '../ChecklistCounter';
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

type ChecklistSectionKey = 'story' | 'tasks' | 'exploration' | 'discovery';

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
  const [expandedSections, setExpandedSections] = useState<
    Record<ChecklistSectionKey, boolean>
  >({
    story: true,
    tasks: true,
    exploration: true,
    discovery: true,
  });
  const [expandedChapters, setExpandedChapters] = useState<
    Record<number, boolean>
  >({});
  const [showCardSetBreakdown, setShowCardSetBreakdown] = useState(false);
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);

  const toggleSection = (key: ChecklistSectionKey) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleChapterOpen = (ch: number) => {
    setExpandedChapters((prev) => ({ ...prev, [ch]: !prev[ch] }));
  };

  const getMapCats = (def: ChecklistRequirementDef) =>
    def.focusCategoryKeys?.length ? def.focusCategoryKeys : def.categoryKeys;

  const selectedReq = selectedReqId
    ? CHECKLIST_REQUIREMENTS.find((r) => r.id === selectedReqId) ?? null
    : null;
  const selectedReqProgress = selectedReq
    ? snap.requirements.get(selectedReq.id)
    : undefined;
  const selectedReqDone = selectedReqProgress
    ? selectedReqProgress.isComplete
    : false;
  const selectedMapCats = selectedReq ? getMapCats(selectedReq) : [];

  const renderSectionHeader = (
    key: ChecklistSectionKey,
    title: string,
    summary: string
  ) => {
    const isOpen = expandedSections[key];
    return (
      <button
        type="button"
        onClick={() => toggleSection(key)}
        aria-expanded={isOpen}
        className="flex w-full cursor-pointer items-center justify-between gap-2 border-b border-[#36284c] pb-1.5 text-left transition-colors hover:border-[#534272]"
      >
        <h3 className="text-[13.5px] font-bold text-[#f3effa]">{title}</h3>
        <span className="flex shrink-0 items-center gap-1.5 text-[11.5px] font-semibold text-[#00d4ff]">
          <span>{summary}</span>
          <ChevronDown
            className={`h-4 w-4 text-[#a89bc0] transition-transform ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>
    );
  };

  const handleCardClick = (
    e: MouseEvent<HTMLDivElement>,
    reqId: string,
    hasActions: boolean
  ) => {
    if (!hasActions) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, input, label, a, [role="checkbox"]')) {
      return;
    }
    setSelectedReqId((prev) => (prev === reqId ? null : reqId));
  };

  const renderReqCard = (def: ChecklistRequirementDef) => {
    const rp = snap.requirements.get(def.id);
    const cur = rp ? rp.current : 0;
    const pct = rp ? rp.percentOf100 : 0;
    const isDone = rp ? rp.isComplete : false;
    const ratio = Math.min(100, (cur / def.target) * 100);
    const mapCats = getMapCats(def);
    const hasActions = def.categoryKeys.length > 0 || mapCats.length > 0;
    const isSelected = selectedReqId === def.id;

    const manualVal = state.manualCounts[def.id] || 0;
    const maxVal = def.manualMax ?? def.target;

    return (
      <div
        key={def.id}
        role={hasActions ? 'button' : undefined}
        tabIndex={hasActions ? 0 : undefined}
        aria-pressed={hasActions ? isSelected : undefined}
        onClick={(e) => handleCardClick(e, def.id, hasActions)}
        onKeyDown={(e) => {
          if (
            hasActions &&
            e.target === e.currentTarget &&
            (e.key === 'Enter' || e.key === ' ')
          ) {
            e.preventDefault();
            setSelectedReqId((prev) => (prev === def.id ? null : def.id));
          }
        }}
        className={`rounded-xl border p-2.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff3b9a] ${
          isSelected
            ? 'cursor-pointer border-[#ff3b9a] bg-[#2a1a3d] shadow-[0_0_0_1px_rgba(255,59,154,0.35)]'
            : isDone
              ? `border-[#2ee59d]/40 bg-[#1e172c] ${hasActions ? 'cursor-pointer hover:border-[#2ee59d]/70' : ''}`
              : `border-[#36284c] bg-[#211732] ${hasActions ? 'cursor-pointer hover:border-[#534272] hover:bg-[#261b39]' : ''}`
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

        <p
          className={`text-[11.5px] leading-relaxed text-[#a89bc0] ${
            def.syncMode === 'video_games' ||
            def.syncMode === 'card_sets' ||
            def.manualLabel !== undefined
              ? 'mb-2'
              : ''
          }`}
        >
          {def.tip}
        </p>

        {def.syncMode === 'video_games' && (
          <div className="space-y-1.5 rounded-lg border border-[#36284c] bg-[#171122] p-2">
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
          <div className="space-y-1.5">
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
          <ChecklistCounter
            id={def.id}
            label={def.manualLabel}
            value={manualVal}
            target={def.target}
            max={maxVal}
            mapSyncedCount={Math.max(0, cur - manualVal)}
            unit={def.unit}
            isComplete={isDone}
            quickIncrements={def.quickIncrements}
            onChange={(nextVal) => onSetManualCount(def.id, nextVal)}
          />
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
    <div className="flex min-h-full flex-col">
      <div className="flex-1 space-y-4 pb-6">
        <section className="space-y-2">
          {renderSectionHeader(
            'story',
            'Main Story (50%)',
            `${snap.storyCompletedCount}/${snap.storyTotalCount} missions (${snap.storyPercent.toFixed(1)}%)`
          )}

          {expandedSections.story && (
            <div className="space-y-2">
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
                            {allDone
                              ? 'Uncheck Chapter'
                              : `✓ Complete All Ch.${ch}`}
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
                                    onCheckedChange={() =>
                                      onToggleMission(m.id)
                                    }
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
            </div>
          )}
        </section>

        <section className="space-y-2">
          {renderSectionHeader(
            'tasks',
            'Tasks & Robberies (27%)',
            `${snap.tasksPercent.toFixed(1)} / 27%`
          )}
          {expandedSections.tasks && (
            <div className="space-y-2">{tasksReqs.map(renderReqCard)}</div>
          )}
        </section>

        <section className="space-y-2">
          {renderSectionHeader(
            'exploration',
            'Exploration & Activities (20%)',
            `${snap.explorationPercent.toFixed(1)} / 20%`
          )}
          {expandedSections.exploration && (
            <div className="space-y-2">{exploreReqs.map(renderReqCard)}</div>
          )}
        </section>

        <section className="space-y-2">
          {renderSectionHeader(
            'discovery',
            'Discovery (3%)',
            `${snap.discoveryPercent.toFixed(1)} / 3%`
          )}
          {expandedSections.discovery && (
            <div className="space-y-2">{discoveryReqs.map(renderReqCard)}</div>
          )}
        </section>
      </div>

      {selectedReq && (
        <CardActionBar
          title={selectedReq.title}
          subtitle={`${(selectedReqProgress?.percentOf100 ?? 0).toFixed(1)} / ${selectedReq.weight}% weight`}
          onClose={() => setSelectedReqId(null)}
        >
          {selectedReq.categoryKeys.length > 0 && (
            <Button
              size="sm"
              disabled={!data || selectedReqDone}
              onClick={() => onStartRequirementRoute(selectedReq.id)}
              className="flex-1"
            >
              {selectedReqDone ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Complete
                </>
              ) : (
                <>
                  <Play className="h-3 w-3 fill-current" /> Route Remaining
                </>
              )}
            </Button>
          )}
          {selectedMapCats.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              disabled={!data}
              onClick={() => onFocusCategoriesOnMap(selectedMapCats)}
              className={selectedReq.categoryKeys.length === 0 ? 'flex-1' : ''}
            >
              <Eye className="h-3.5 w-3.5" /> Show on Map
            </Button>
          )}
        </CardActionBar>
      )}
    </div>
  );
}
