import { cn } from '../../lib/utils';

export function ProgressBar({
  value,
  className,
  barClassName,
}: {
  value: number;
  className?: string;
  barClassName?: string;
}) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div
      className={cn(
        'h-1.5 w-full overflow-hidden rounded-full bg-[#100c17]',
        className
      )}
    >
      <div
        className={cn(
          'h-full rounded-full bg-gradient-to-r from-[#ff3b9a] to-[#00d4ff] transition-all duration-300',
          barClassName
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
