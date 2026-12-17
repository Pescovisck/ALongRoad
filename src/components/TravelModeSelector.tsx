import { Car, Plane, Ship, Sparkles } from 'lucide-react';
import type { ResolvedVehicle, TravelMode } from '../types';

const MODES: Array<{
  id: TravelMode;
  label: string;
  icon: typeof Car;
  title: string;
}> = [
  {
    id: 'auto',
    label: 'Auto',
    icon: Sparkles,
    title: 'Auto picks Car for ground sweeps, Boat for ocean, Heli for stunts',
  },
  {
    id: 'car',
    label: 'Car',
    icon: Car,
    title: 'Prefer roads, highways, and bridges; avoid open water',
  },
  {
    id: 'heli',
    label: 'Heli',
    icon: Plane,
    title: 'Direct straight-line flight across water and terrain',
  },
  {
    id: 'boat',
    label: 'Boat',
    icon: Ship,
    title: 'Prefer coastal channels and waterways; avoid inland detours',
  },
];

const VEHICLE_LABELS: Record<ResolvedVehicle, string> = {
  car: 'Car',
  heli: 'Heli',
  boat: 'Boat',
};

export function TravelModeSelector({
  mode,
  resolvedVehicle,
  onChange,
  compact = false,
  idPrefix = 'travel-mode',
}: {
  mode: TravelMode;
  resolvedVehicle?: ResolvedVehicle;
  onChange: (mode: TravelMode) => void;
  compact?: boolean;
  idPrefix?: string;
}) {
  return (
    <div
      role="group"
      aria-label="Route vehicle mode"
      className={`inline-grid grid-cols-4 gap-0.5 rounded-lg border border-[#3a2d4f] bg-[#140e1f] p-0.5 ${
        compact ? '' : 'w-full'
      }`}
    >
      {MODES.map((m) => {
        const Icon = m.icon;
        const active = mode === m.id;
        const showAutoBadge = m.id === 'auto' && active && resolvedVehicle && compact;
        return (
          <button
            key={m.id}
            type="button"
            id={`${idPrefix}-${m.id}`}
            aria-pressed={active}
            title={m.title}
            onClick={() => onChange(m.id)}
            className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-md font-semibold transition-colors ${
              compact ? 'px-1.5 py-0.5 text-[10.5px]' : 'px-2 py-1 text-[11px]'
            } ${
              active
                ? m.id === 'boat'
                  ? 'bg-[#00d4ff]/20 text-[#5ce1ff] shadow-[inset_0_0_0_1px_rgba(0,212,255,0.45)]'
                  : m.id === 'heli'
                    ? 'bg-[#ffd166]/18 text-[#ffd166] shadow-[inset_0_0_0_1px_rgba(255,209,102,0.45)]'
                    : 'bg-[#ff3b9a]/22 text-[#ff8ac4] shadow-[inset_0_0_0_1px_rgba(255,59,154,0.5)]'
                : 'text-[#a89bc0] hover:bg-white/[0.04] hover:text-[#f3effa]'
            }`}
          >
            <Icon className={compact ? 'h-2.5 w-2.5 shrink-0' : 'h-3 w-3 shrink-0'} />
            <span>
              {showAutoBadge ? `Auto (${VEHICLE_LABELS[resolvedVehicle]})` : m.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
