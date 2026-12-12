import { useState } from 'react';
import {
  Check,
  ChevronDown,
  Clock,
  Compass,
  Eye,
  Gift,
  ListOrdered,
  Play,
  RotateCcw,
} from 'lucide-react';
import { SECRET_ROUTES } from '../../data/secretsRoutesData';
import type {
  ActiveRoute,
  AppState,
  LoadedMapData,
  SecretRouteDef,
} from '../../types';
import { CardActionBar } from '../CardActionBar';
import { CategoryIconBadge } from '../CategoryIconBadge';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

type SecretSectionKey =
  | 'ordered_mysteries'
  | 'easter_egg_tour'
  | 'bonus_collectibles';

export function SecretsTab({
  state,
  data,
  activeRoute,
  onStartSecretRoute,
  onFilterSecretRoute,
}: {
  state: AppState;
  data: LoadedMapData | null;
  activeRoute: ActiveRoute | null;
  onStartSecretRoute: (def: SecretRouteDef) => void;
  onFilterSecretRoute: (def: SecretRouteDef) => void;
}) {
  const [expandedSections, setExpandedSections] = useState<
    Record<SecretSectionKey, boolean>
  >({
    ordered_mysteries: true,
    easter_egg_tour: true,
    bonus_collectibles: true,
  });
  const [selectedSecretId, setSelectedSecretId] = useState<string | null>(null);

  const toggleSection = (key: SecretSectionKey) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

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

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex-1 space-y-4 pb-6">
        <div className="rounded-xl border border-[#a855f7]/45 bg-gradient-to-br from-[#a855f7]/16 to-[#00d4ff]/10 p-3">
          <strong className="block text-[13px] font-bold text-[#f3effa]">
            Optional Mysteries &amp; True 100%
          </strong>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#b8abd0]">
            Multi-step Easter eggs preserve their exact puzzle order (never
            reordered) and display button, lever, keypad, and time cues right in
            the HUD. Click any mystery or route card below to launch or filter
            it.
          </p>
        </div>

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
