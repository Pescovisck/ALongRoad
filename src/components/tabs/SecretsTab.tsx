import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Clock,
  Compass,
  Eye,
  EyeOff,
  Gift,
  ListOrdered,
  MapPin,
  Play,
  RotateCcw,
  Search,
  Trophy,
  X,
} from 'lucide-react';
import { SECRET_ROUTES } from '../../data/secretsRoutesData';
import { evaluateTrophies, type TrophyStatus } from '../../data/trophiesData';
import type {
  ActiveRoute,
  AppState,
  LoadedMapData,
  ProgressSnapshot,
  SecretRouteDef,
  TrophyTier,
} from '../../types';
import { CardActionBar } from '../CardActionBar';
import { CategoryIconBadge } from '../CategoryIconBadge';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';

type SecretSectionKey =
  | 'trophies'
  | 'ordered_mysteries'
  | 'easter_egg_tour'
  | 'bonus_collectibles';

type TrophyFilter = 'all' | 'pinned' | 'routeable' | 'todo' | 'hidden' | 'story';

const TIER_STYLES: Record<
  TrophyTier,
  { label: string; dot: string; text: string; badgeClass: string }
> = {
  platinum: {
    label: 'Plat',
    dot: 'bg-[#e0f2fe]',
    text: 'text-[#e0f2fe]',
    badgeClass: 'border-[#bae6fd]/45 bg-[#e0f2fe]/12 text-[#e0f2fe]',
  },
  gold: {
    label: 'Gold',
    dot: 'bg-[#ffd166]',
    text: 'text-[#ffd166]',
    badgeClass: 'border-[#ffd166]/45 bg-[#ffd166]/12 text-[#ffd166]',
  },
  silver: {
    label: 'Silver',
    dot: 'bg-[#cbd5e1]',
    text: 'text-[#cbd5e1]',
    badgeClass: 'border-[#cbd5e1]/40 bg-[#cbd5e1]/12 text-[#e2e8f0]',
  },
  bronze: {
    label: 'Bronze',
    dot: 'bg-[#d97757]',
    text: 'text-[#e89d80]',
    badgeClass: 'border-[#d97757]/45 bg-[#d97757]/12 text-[#f0aa8e]',
  },
};

export function SecretsTab({
  state,
  data,
  snap,
  activeRoute,
  onStartSecretRoute,
  onFilterSecretRoute,
  onToggleTrophy,
  onLocateTrophyMarker,
  onShowTrophiesOnMap,
  onRouteTrophyLocations,
  onRouteTrophy,
  onFilterTrophyMap,
}: {
  state: AppState;
  data: LoadedMapData | null;
  snap: ProgressSnapshot;
  activeRoute: ActiveRoute | null;
  onStartSecretRoute: (def: SecretRouteDef) => void;
  onFilterSecretRoute: (def: SecretRouteDef) => void;
  onToggleTrophy: (trophyId: string) => void;
  onLocateTrophyMarker: (trophyId: string) => void;
  onShowTrophiesOnMap: () => void;
  onRouteTrophyLocations: () => void;
  onRouteTrophy: (trophyId: string) => void;
  onFilterTrophyMap: (trophyId: string) => void;
}) {
  const [expandedSections, setExpandedSections] = useState<
    Record<SecretSectionKey, boolean>
  >({
    trophies: true,
    ordered_mysteries: true,
    easter_egg_tour: true,
    bonus_collectibles: true,
  });
  const [selectedSecretId, setSelectedSecretId] = useState<string | null>(null);
  const [trophyFilter, setTrophyFilter] = useState<TrophyFilter>('all');
  const [trophyQuery, setTrophyQuery] = useState('');
  const [maskHidden, setMaskHidden] = useState(false);
  const [expandedTrophies, setExpandedTrophies] = useState<
    Record<string, boolean>
  >({});

  const toggleSection = (key: SecretSectionKey) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleTrophyExpanded = (trophyId: string) => {
    setExpandedTrophies((prev) => ({ ...prev, [trophyId]: !prev[trophyId] }));
  };

  const trophySummary = useMemo(
    () => evaluateTrophies(state, data, snap),
    [state, data, snap]
  );

  const filteredTrophies = useMemo(() => {
    const q = trophyQuery.trim().toLowerCase();
    return trophySummary.statuses.filter((status) => {
      const { trophy, completed } = status;
      if (trophyFilter === 'pinned' && !trophy.mapLocation) return false;
      if (trophyFilter === 'routeable' && !trophy.mapAction?.routeStrategy)
        return false;
      if (trophyFilter === 'todo' && completed) return false;
      if (trophyFilter === 'hidden' && !trophy.hidden) return false;
      if (trophyFilter === 'story' && trophy.category !== 'story') return false;

      if (q) {
        const hay = [
          trophy.name,
          trophy.description,
          trophy.guide,
          trophy.mapLocation?.placeName ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [trophySummary.statuses, trophyFilter, trophyQuery]);

  const routeableCount = useMemo(
    () =>
      trophySummary.statuses.filter((s) =>
        Boolean(s.trophy.mapAction?.routeStrategy)
      ).length,
    [trophySummary.statuses]
  );
  const hiddenCount = useMemo(
    () => trophySummary.statuses.filter((s) => s.trophy.hidden).length,
    [trophySummary.statuses]
  );
  const storyCount = useMemo(
    () =>
      trophySummary.statuses.filter((s) => s.trophy.category === 'story')
        .length,
    [trophySummary.statuses]
  );

  const getCounts = (def: SecretRouteDef): { done: number; total: number } => {
    if (!data) return { done: 0, total: 0 };
    let total = 0;
    let done = 0;
    for (const ck of def.categoryKeys) {
      const cat = data.categoriesByKey.get(ck);
      if (!cat) continue;
      total += cat.markers.length;
      for (const m of cat.markers) {
        if (state.completedMarkers[m.id]) done += 1;
      }
    }
    return { done, total };
  };

  const selectedSecret = selectedSecretId
    ? SECRET_ROUTES.find((r) => r.id === selectedSecretId) ?? null
    : null;
  const selectedCounts = selectedSecret
    ? getCounts(selectedSecret)
    : { done: 0, total: 0 };
  const selectedComplete =
    selectedCounts.total > 0 && selectedCounts.done >= selectedCounts.total;

  const renderSectionHeader = (
    key: SecretSectionKey,
    title: string,
    countLabel: string,
    accentClass = 'text-[#00d4ff]'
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
        <span
          className={`flex shrink-0 items-center gap-1.5 text-[11.5px] font-semibold ${accentClass}`}
        >
          <span>{countLabel}</span>
          <ChevronDown
            className={`h-4 w-4 text-[#a89bc0] transition-transform ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>
    );
  };

  const renderTrophyRow = (status: TrophyStatus) => {
    const { trophy, completed, autoCompleted, progressLabel } = status;
    const tierStyle = TIER_STYLES[trophy.tier];
    const isExpanded = Boolean(expandedTrophies[trophy.id]);
    const isSpoilerMasked = maskHidden && trophy.hidden && !completed;
    const isAutoOnly = autoCompleted && !status.manualCompleted;

    return (
      <div
        key={trophy.id}
        className={`rounded-xl border px-2.5 py-2 transition-colors ${
          completed
            ? 'border-[#2ee59d]/35 bg-[#1b1729]'
            : 'border-[#36284c] bg-[#211732] hover:border-[#4b3b68]'
        }`}
      >
        <div className="flex items-start gap-2">
          <div className="pt-0.5">
            <Checkbox
              checked={completed}
              disabled={isAutoOnly}
              onCheckedChange={() => onToggleTrophy(trophy.id)}
              aria-label={`Mark trophy "${trophy.name}" as ${completed ? 'incomplete' : 'complete'}`}
              title={
                isAutoOnly
                  ? 'Auto-tracked from your checklist/map progress'
                  : `Toggle "${trophy.name}"`
              }
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => toggleTrophyExpanded(trophy.id)}
                className={`cursor-pointer text-left text-[12px] font-bold leading-snug hover:text-white ${
                  completed ? 'text-[#c9f7e5]' : 'text-[#f3effa]'
                }`}
              >
                {trophy.name}
              </button>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0 text-[9.5px] font-semibold uppercase tracking-wide ${tierStyle.badgeClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${tierStyle.dot}`} />
                {tierStyle.label}
              </span>
              {trophy.gamerscore && (
                <span className="text-[10px] font-medium text-[#a89bc0] tabular-nums">
                  {trophy.gamerscore}G
                </span>
              )}
              {trophy.hidden && (
                <span className="rounded-full border border-[#a855f7]/35 bg-[#a855f7]/12 px-1.5 py-0 text-[9.5px] font-semibold text-[#d8b4fe]">
                  Hidden
                </span>
              )}
              {progressLabel && (
                <Badge variant={completed ? 'success' : 'cyan'}>
                  {progressLabel}
                </Badge>
              )}
              {isAutoOnly && (
                <span
                  title="Auto-tracked from your checklist or map progress"
                  className="rounded-full border border-[#2ee59d]/35 bg-[#2ee59d]/10 px-1.5 py-0 text-[9.5px] font-semibold text-[#2ee59d]"
                >
                  Auto
                </span>
              )}
            </div>

            <p className="mt-0.5 text-[11px] leading-snug text-[#a89bc0]">
              {isSpoilerMasked
                ? 'Hidden trophy — turn off "Mask Hidden" to reveal.'
                : trophy.description}
            </p>

            {trophy.missableNote && !isSpoilerMasked && (
              <p className="mt-1 flex items-center gap-1 text-[10.5px] font-medium text-[#ffd166]">
                <AlertTriangle className="h-3 w-3 shrink-0" />
                <span>{trophy.missableNote}</span>
              </p>
            )}

            {trophy.mapAction && !isSpoilerMasked && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {trophy.mapAction.routeStrategy && (
                  <Button
                    size="xs"
                    variant="secondary"
                    disabled={!data}
                    onClick={() => onRouteTrophy(trophy.id)}
                    title={`Build optimized route for "${trophy.name}"`}
                    className="h-6 border-[#00d4ff]/45 bg-[#00d4ff]/12 px-2 text-[10.5px] text-[#5ce1ff] hover:border-[#00d4ff] hover:bg-[#00d4ff]/20"
                  >
                    <Compass className="h-3 w-3" />{' '}
                    {trophy.mapAction.routeLabel || 'Route'}
                  </Button>
                )}
                <Button
                  size="xs"
                  variant="secondary"
                  disabled={!data}
                  onClick={() => onFilterTrophyMap(trophy.id)}
                  title={`Show map spots for "${trophy.name}"`}
                  className="h-6 px-2 text-[10.5px]"
                >
                  <Eye className="h-3 w-3" /> Filter Map
                </Button>
              </div>
            )}

            {isExpanded && !isSpoilerMasked && (
              <div className="mt-1.5 rounded-lg border border-white/5 bg-[#150f20] px-2 py-1.5 text-[11px] leading-relaxed text-[#c9bedd]">
                <p>{trophy.guide}</p>
                {trophy.mapLocation && (
                  <p className="mt-1 text-[10.5px] text-[#ffd166]">
                    <strong>Spot:</strong> {trophy.mapLocation.placeName}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1">
            {trophy.mapLocation && (
              <Button
                size="xs"
                variant="secondary"
                disabled={!data}
                onClick={() => onLocateTrophyMarker(trophy.id)}
                title={`Locate ${trophy.mapLocation.placeName} on map`}
                className="border-[#ffd166]/45 bg-[#ffd166]/12 px-2 text-[#ffd166] hover:border-[#ffd166] hover:bg-[#ffd166]/20"
              >
                <MapPin className="h-3 w-3" /> Locate
              </Button>
            )}
            <button
              type="button"
              onClick={() => toggleTrophyExpanded(trophy.id)}
              aria-expanded={isExpanded}
              aria-label={`${isExpanded ? 'Hide' : 'Show'} unlock guide for ${trophy.name}`}
              className="inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-medium text-[#a89bc0] hover:bg-white/5 hover:text-white"
            >
              Guide
              <ChevronDown
                className={`h-3 w-3 transition-transform ${
                  isExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderCard = (def: SecretRouteDef) => {
    const { done, total } = getCounts(def);
    const isComplete = total > 0 && done >= total;
    const isSelected = selectedSecretId === def.id;
    const isActive =
      Boolean(activeRoute) &&
      (activeRoute?.id === `ordered_${def.categoryKeys.join('_')}` ||
        activeRoute?.title === def.title);

    return (
      <div
        key={def.id}
        role="button"
        tabIndex={0}
        aria-pressed={isSelected}
        onClick={() =>
          setSelectedSecretId((prev) => (prev === def.id ? null : def.id))
        }
        onDoubleClick={() => {
          if (data && total > 0 && (def.ordered || !isComplete)) {
            onStartSecretRoute(def);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setSelectedSecretId((prev) => (prev === def.id ? null : def.id));
          }
        }}
        className={`cursor-pointer rounded-xl border p-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff3b9a] ${
          isSelected
            ? 'border-[#ff3b9a] bg-[#2a1a3d] shadow-[0_0_0_1px_rgba(255,59,154,0.35)]'
            : isActive
              ? 'border-[#e879f9] bg-[#291b3c]'
              : isComplete
                ? 'border-[#2ee59d]/40 bg-[#1e172c] hover:border-[#2ee59d]/70'
                : 'border-[#36284c] bg-[#211732] hover:border-[#534272] hover:bg-[#271b3b]'
        }`}
      >
        <div className="mb-1.5 flex items-start gap-2">
          <CategoryIconBadge icon={def.icon} color={def.color} size="md" />
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-bold leading-snug text-[#f3effa]">
              {isComplete ? '✓ ' : ''}
              {def.title}
            </div>
            <div className="text-[11px] text-[#a89bc0]">{def.subtitle}</div>
          </div>
          <Badge variant={isComplete ? 'success' : 'default'}>
            {done}/{total || '—'}
          </Badge>
        </div>

        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {isActive && <Badge variant="pink">Active</Badge>}
          <Badge variant={def.ordered ? 'purple' : 'cyan'}>
            {def.ordered ? (
              <>
                <ListOrdered className="h-3 w-3" /> Strict Order
              </>
            ) : (
              <>
                <Compass className="h-3 w-3" /> Fastest Path
              </>
            )}
          </Badge>
          <Badge variant="default">{def.badge}</Badge>
          {def.requirementsNote && (
            <Badge variant="gold">
              <Clock className="h-3 w-3" /> {def.requirementsNote}
            </Badge>
          )}
        </div>

        <p
          className={`text-[11.5px] leading-relaxed text-[#a89bc0] ${
            def.rewardNote ? 'mb-2' : ''
          }`}
        >
          {def.summary}
        </p>

        {def.rewardNote && (
          <p className="flex items-start gap-1.5 text-[11.5px] text-[#2ee59d]">
            <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <strong>Reward:</strong> {def.rewardNote}
            </span>
          </p>
        )}
      </div>
    );
  };

  const orderedMysteries = SECRET_ROUTES.filter(
    (r) => r.section === 'ordered_mysteries'
  );
  const tourRoutes = SECRET_ROUTES.filter(
    (r) => r.section === 'easter_egg_tour'
  );
  const tourTotal = tourRoutes.reduce(
    (sum, r) => sum + getCounts(r).total,
    0
  );
  const bonusRoutes = SECRET_ROUTES.filter(
    (r) => r.section === 'bonus_collectibles'
  );

  const filterButtons: Array<{ id: TrophyFilter; label: string }> = [
    { id: 'all', label: `All (${trophySummary.total})` },
    { id: 'routeable', label: `Routeable (${routeableCount})` },
    { id: 'pinned', label: `On Map (${trophySummary.pinnedCount})` },
    {
      id: 'todo',
      label: `Todo (${trophySummary.total - trophySummary.completedCount})`,
    },
    { id: 'hidden', label: `Hidden (${hiddenCount})` },
    { id: 'story', label: `Story (${storyCount})` },
  ];

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex-1 space-y-4 pb-6">
        <div className="rounded-xl border border-[#a855f7]/45 bg-gradient-to-br from-[#a855f7]/16 to-[#00d4ff]/10 p-3">
          <strong className="block text-[13px] font-bold text-[#f3effa]">
            Trophies, Mysteries &amp; True 100%
          </strong>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#b8abd0]">
            Track all 55 GTA VI trophies (8 pinned directly on the map) and
            ordered Easter egg guides. Story, stunt, vault, card, and WAiNK
            trophies sync automatically with your checklist.
          </p>
        </div>

        <section id="trophies-section" className="space-y-2.5">
          {renderSectionHeader(
            'trophies',
            'Trophies & Achievements',
            `${trophySummary.completedCount}/${trophySummary.total}`,
            'text-[#ffd166]'
          )}

          {expandedSections.trophies && (
            <div className="space-y-2.5">
              <div className="rounded-xl border border-[#ffd166]/35 bg-gradient-to-br from-[#ffd166]/10 to-[#211732] p-2.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#ffd166]">
                    <Trophy className="h-3.5 w-3.5" />
                    <span>
                      {trophySummary.completedCount} / {trophySummary.total}{' '}
                      Earned
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-semibold tabular-nums">
                    {(
                      ['platinum', 'gold', 'silver', 'bronze'] as TrophyTier[]
                    ).map((tier) => (
                      <span
                        key={tier}
                        className={`inline-flex items-center gap-1 ${TIER_STYLES[tier].text}`}
                        title={`${tier.charAt(0).toUpperCase() + tier.slice(1)} trophies`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${TIER_STYLES[tier].dot}`}
                        />
                        {trophySummary.tiers[tier].done}/
                        {trophySummary.tiers[tier].total}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <Button
                    size="xs"
                    id="route-trophy-spots-btn"
                    disabled={
                      !data ||
                      trophySummary.pinnedCompletedCount >=
                        trophySummary.pinnedCount
                    }
                    onClick={onRouteTrophyLocations}
                    className="w-full"
                  >
                    <Compass className="h-3 w-3" /> Route{' '}
                    {trophySummary.pinnedCount} Spots
                  </Button>
                  <Button
                    size="xs"
                    variant="secondary"
                    id="show-trophy-spots-btn"
                    disabled={!data}
                    onClick={onShowTrophiesOnMap}
                    className="w-full border-[#ffd166]/40 text-[#ffd166] hover:border-[#ffd166] hover:bg-[#ffd166]/12"
                  >
                    <MapPin className="h-3 w-3" /> Show on Map
                  </Button>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[#a89bc0]" />
                  <input
                    id="trophy-search-input"
                    type="text"
                    value={trophyQuery}
                    onChange={(e) => setTrophyQuery(e.target.value)}
                    placeholder="Filter trophies or locations..."
                    className="h-7 w-full rounded-lg border border-[#3a2d4f] bg-[#110c19] pl-7 pr-6 text-[11.5px] text-[#f3effa] placeholder:text-[#7c6f94] focus:border-[#ffd166] focus:outline-none"
                  />
                  {trophyQuery && (
                    <button
                      type="button"
                      onClick={() => setTrophyQuery('')}
                      aria-label="Clear trophy filter"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer text-[#a89bc0] hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
                <Button
                  size="xs"
                  variant="secondary"
                  id="trophy-spoiler-toggle"
                  onClick={() => setMaskHidden((v) => !v)}
                  title={
                    maskHidden
                      ? 'Show hidden trophy descriptions'
                      : 'Mask hidden trophy descriptions'
                  }
                  className="h-7 shrink-0 gap-1 px-2"
                >
                  {maskHidden ? (
                    <>
                      <Eye className="h-3 w-3" /> Show Hidden
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3 w-3" /> Mask Hidden
                    </>
                  )}
                </Button>
              </div>

              <div className="flex flex-wrap gap-1">
                {filterButtons.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setTrophyFilter(btn.id)}
                    className={`cursor-pointer rounded-full border px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                      trophyFilter === btn.id
                        ? 'border-[#ffd166] bg-[#ffd166]/18 text-[#ffd166]'
                        : 'border-[#3a2d4f] bg-[#181124] text-[#a89bc0] hover:border-[#534272] hover:text-white'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                {filteredTrophies.length === 0 ? (
                  <p className="rounded-lg border border-[#36284c] bg-[#171122] p-2.5 text-center text-[11.5px] text-[#a89bc0]">
                    No trophies match your filter.
                  </p>
                ) : (
                  filteredTrophies.map(renderTrophyRow)
                )}
              </div>
            </div>
          )}
        </section>

        <section className="space-y-2">
          {renderSectionHeader(
            'ordered_mysteries',
            'Multi-Step Easter Eggs (Ordered)',
            `${orderedMysteries.length} mysteries`,
            'text-[#e879f9]'
          )}
          {expandedSections.ordered_mysteries && (
            <div className="space-y-2">{orderedMysteries.map(renderCard)}</div>
          )}
        </section>

        <section className="space-y-2">
          {renderSectionHeader(
            'easter_egg_tour',
            'Standalone Easter Eggs Tour',
            `${tourTotal || 29} locations`
          )}
          {expandedSections.easter_egg_tour && (
            <div className="space-y-2">{tourRoutes.map(renderCard)}</div>
          )}
        </section>

        <section className="space-y-2">
          {renderSectionHeader(
            'bonus_collectibles',
            'Bonus & True 100% Collectibles',
            `${bonusRoutes.length} routes`
          )}
          {expandedSections.bonus_collectibles && (
            <div className="space-y-2">{bonusRoutes.map(renderCard)}</div>
          )}
        </section>
      </div>

      {selectedSecret && (
        <CardActionBar
          title={selectedSecret.title}
          subtitle={`${selectedCounts.done}/${selectedCounts.total || '—'} completed • ${selectedSecret.badge}`}
          onClose={() => setSelectedSecretId(null)}
        >
          <Button
            size="sm"
            disabled={
              !data ||
              selectedCounts.total === 0 ||
              (!selectedSecret.ordered && selectedComplete)
            }
            onClick={() => onStartSecretRoute(selectedSecret)}
            className="flex-1"
          >
            {selectedSecret.ordered ? (
              selectedComplete ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" /> Replay Guide
                </>
              ) : (
                <>
                  <Play className="h-3 w-3 fill-current" /> Start Ordered Guide
                </>
              )
            ) : selectedComplete ? (
              <>
                <Check className="h-3.5 w-3.5" /> All Complete
              </>
            ) : (
              <>
                <Play className="h-3 w-3 fill-current" /> Start Route
              </>
            )}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!data}
            onClick={() => onFilterSecretRoute(selectedSecret)}
          >
            <Eye className="h-3.5 w-3.5" /> Filter Map
          </Button>
        </CardActionBar>
      )}
    </div>
  );
}
