import { useEffect, useState } from 'react';
import { Check, Minus, Plus, RotateCcw } from 'lucide-react';
import { Button } from './ui/button';

export interface ChecklistCounterProps {
  id: string;
  label: string;
  value: number;
  target: number;
  max: number;
  mapSyncedCount: number;
  unit: 'count' | 'sets' | 'currency';
  isComplete: boolean;
  quickIncrements?: number[];
  onChange: (nextVal: number) => void;
}

function formatIncrementLabel(
  val: number,
  unit: 'count' | 'sets' | 'currency'
): string {
  if (unit === 'currency') {
    if (val >= 1000 && val % 1000 === 0) {
      return `+$${val / 1000}k`;
    }
    return `+$${val.toLocaleString()}`;
  }
  return `+${val}`;
}

function formatStepAmount(
  val: number,
  unit: 'count' | 'sets' | 'currency'
): string {
  return unit === 'currency' ? `$${val.toLocaleString()}` : String(val);
}

/**
 * Compact Vice HUD stepper + quick-add control for manual and hybrid checklist counters.
 */
export function ChecklistCounter({
  id,
  label,
  value,
  target,
  max,
  mapSyncedCount,
  unit,
  isComplete,
  quickIncrements,
  onChange,
}: ChecklistCounterProps) {
  const inputId = `manual-counter-${id}`;
  const step = unit === 'currency' ? 5000 : 1;
  const targetManualNeeded = Math.min(max, Math.max(0, target - mapSyncedCount));

  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState(() => String(value));

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(value));
    }
  }, [value, isFocused]);

  const clampValue = (raw: number) => Math.min(max, Math.max(0, Math.round(raw)));

  const commitDraft = (rawText: string) => {
    const trimmed = rawText.trim();
    if (trimmed === '') {
      onChange(0);
      setDraft('0');
      return;
    }
    const parsed = Number(trimmed);
    const next = Number.isFinite(parsed) ? clampValue(parsed) : value;
    onChange(next);
    setDraft(String(next));
  };

  const quickChips = (quickIncrements ?? []).filter((inc) => inc !== step);
  const formattedStep = formatStepAmount(step, unit);

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="rounded-lg border border-[#322449] bg-[#140e1f]/90 p-2"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="text-[11px] font-medium leading-tight text-[#b5a7cc]"
        >
          {label}
        </label>
        {mapSyncedCount > 0 && (
          <span className="shrink-0 rounded bg-[#00d4ff]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#00d4ff]">
            Map: +{mapSyncedCount}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <div className="flex min-w-0 flex-1 items-center overflow-hidden rounded-md border border-[#3a2d4f] bg-[#0e0a16] transition-colors focus-within:border-[#ff3b9a] focus-within:ring-1 focus-within:ring-[#ff3b9a]/35">
          <button
            type="button"
            disabled={value <= 0}
            aria-label="Decrease value"
            title={`-${formattedStep}`}
            onClick={() => onChange(Math.max(0, value - step))}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border-r border-[#2b203d] text-[#b5a7cc] transition-colors hover:bg-[#221833] hover:text-[#f3effa] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>

          <div className="flex min-w-0 flex-1 items-center">
            {unit === 'currency' && (
              <span className="select-none pl-1.5 font-mono text-[11px] text-[#7e6f99]">
                $
              </span>
            )}
            <input
              id={inputId}
              type="number"
              inputMode="numeric"
              min={0}
              max={max}
              step={step}
              value={isFocused ? draft : String(value)}
              onFocus={(e) => {
                setIsFocused(true);
                setDraft(String(value));
                e.currentTarget.select();
              }}
              onChange={(e) => {
                const raw = e.target.value;
                setDraft(raw);
                if (raw.trim() === '') return;
                const parsed = Number(raw);
                if (Number.isFinite(parsed)) {
                  onChange(clampValue(parsed));
                }
              }}
              onBlur={() => {
                setIsFocused(false);
                commitDraft(draft);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  commitDraft(draft);
                  e.currentTarget.blur();
                } else if (e.key === 'Escape') {
                  setDraft(String(value));
                  setIsFocused(false);
                  e.currentTarget.blur();
                }
              }}
              className="no-spinner h-7 w-full min-w-0 bg-transparent px-1.5 text-center font-mono text-xs font-semibold tabular-nums text-[#f3effa] focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={value >= max}
            aria-label="Increase value"
            title={`+${formattedStep}`}
            onClick={() => onChange(Math.min(max, value + step))}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border-l border-[#2b203d] text-[#b5a7cc] transition-colors hover:bg-[#221833] hover:text-[#f3effa] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          disabled={value <= 0}
          aria-label="Reset manual counter"
          title="Reset manual counter to 0"
          onClick={() => onChange(0)}
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#3a2d4f] bg-[#1a1328] text-[#9e8fba] transition-colors hover:border-[#ff5a6e]/50 hover:bg-[#ff5a6e]/10 hover:text-[#ff5a6e] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[#3a2d4f] disabled:hover:bg-[#1a1328] disabled:hover:text-[#9e8fba]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        {isComplete ? (
          <Button
            size="sm"
            variant="outline"
            disabled
            aria-label="Requirement complete"
            className="h-7 shrink-0 border-[#2ee59d]/40 bg-[#2ee59d]/12 px-2.5 text-[11px] font-semibold text-[#2ee59d] disabled:opacity-100"
          >
            <Check className="h-3 w-3" />
            <span>Done</span>
          </Button>
        ) : (
          <Button
            size="sm"
            variant="cyan"
            title={`Fill to complete target (${formatStepAmount(targetManualNeeded, unit)})`}
            onClick={() => onChange(targetManualNeeded)}
            className="h-7 shrink-0 px-2.5 text-[11px] font-semibold"
          >
            <Check className="h-3 w-3" />
            <span>Done</span>
          </Button>
        )}
      </div>

      {quickChips.length > 0 && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <span className="mr-0.5 text-[10px] font-medium uppercase tracking-wider text-[#7e6f99]">
            Add
          </span>
          {quickChips.map((inc) => (
            <Button
              key={inc}
              size="xs"
              variant="secondary"
              disabled={value >= max}
              onClick={() => onChange(Math.min(max, value + inc))}
              className="h-6 px-2 font-mono text-[11px] tabular-nums"
            >
              {formatIncrementLabel(inc, unit)}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
