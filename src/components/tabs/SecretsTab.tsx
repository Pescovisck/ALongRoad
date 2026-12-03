import {
  Check,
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
import { CategoryIconBadge } from '../CategoryIconBadge';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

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

  const renderCard = (def: SecretRouteDef) => {
    const { done, total } = getCounts(def);
    const isComplete = total > 0 && done >= total;
    const isActive =
      Boolean(activeRoute) &&
      (activeRoute?.id === `ordered_${def.categoryKeys.join('_')}` ||
        activeRoute?.title === def.title);

    return (
      <div
        key={def.id}
        className={`rounded-xl border p-2.5 transition-all ${
          isActive
            ? 'border-[#e879f9] bg-[#291b3c] shadow-[0_0_0_1px_rgba(232,121,249,0.3)]'
            : isComplete
              ? 'border-[#2ee59d]/40 bg-[#1e172c]'
              : 'border-[#36284c] bg-[#211732]'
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

        <p className="mb-2 text-[11.5px] leading-relaxed text-[#a89bc0]">
          {def.summary}
        </p>

        {def.rewardNote && (
          <p className="mb-2 flex items-start gap-1.5 text-[11.5px] text-[#2ee59d]">
            <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <strong>Reward:</strong> {def.rewardNote}
            </span>
          </p>
        )}

        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            disabled={!data || total === 0 || (!def.ordered && isComplete)}
            onClick={() => onStartSecretRoute(def)}
          >
            {def.ordered ? (
              isComplete ? (
                <>
                  <RotateCcw className="h-3 w-3" /> Replay Guide
                </>
              ) : (
                <>
                  <Play className="h-3 w-3 fill-current" /> Start Ordered Guide
                </>
              )
            ) : isComplete ? (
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
            onClick={() => onFilterSecretRoute(def)}
          >
            <Eye className="h-3.5 w-3.5" /> Filter Map
          </Button>
        </div>
      </div>
    );
  };

  const orderedMysteries = SECRET_ROUTES.filter(
    (r) => r.section === 'ordered_mysteries'
  );
  const tourRoutes = SECRET_ROUTES.filter(
    (r) => r.section === 'easter_egg_tour'
  );
  const bonusRoutes = SECRET_ROUTES.filter(
    (r) => r.section === 'bonus_collectibles'
  );

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#a855f7]/45 bg-gradient-to-br from-[#a855f7]/16 to-[#00d4ff]/10 p-3">
        <strong className="block text-[13px] font-bold text-[#f3effa]">
          Optional Mysteries &amp; True 100%
        </strong>
        <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#b8abd0]">
          Multi-step Easter eggs preserve their exact puzzle order (never
          reordered) and display button, lever, keypad, and time cues right in
          the HUD.
        </p>
      </div>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between border-b border-[#36284c] pb-1">
          <h3 className="text-[13.5px] font-bold text-[#f3effa]">
            Multi-Step Easter Eggs (Ordered)
          </h3>
          <span className="text-[11.5px] font-semibold text-[#e879f9]">
            {orderedMysteries.length} mysteries
          </span>
        </div>
        {orderedMysteries.map(renderCard)}
      </section>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between border-b border-[#36284c] pb-1">
          <h3 className="text-[13.5px] font-bold text-[#f3effa]">
            Standalone Easter Eggs Tour
          </h3>
          <span className="text-[11.5px] font-semibold text-[#00d4ff]">
            25 locations
          </span>
        </div>
        {tourRoutes.map(renderCard)}
      </section>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between border-b border-[#36284c] pb-1">
          <h3 className="text-[13.5px] font-bold text-[#f3effa]">
            Bonus &amp; True 100% Collectibles
          </h3>
          <span className="text-[11.5px] font-semibold text-[#00d4ff]">
            {bonusRoutes.length} routes
          </span>
        </div>
        {bonusRoutes.map(renderCard)}
      </section>
    </div>
  );
}
