import { cn } from '../../lib/utils';

export function getBorderBeamGradient(variant: 'pink' | 'purple' = 'pink'): string {
  return variant === 'purple'
    ? 'linear-gradient(120deg, rgba(168,85,247,0.9), rgba(0,212,255,0.85), rgba(232,121,249,0.85))'
    : 'linear-gradient(120deg, rgba(255,59,154,0.92), rgba(0,212,255,0.85), rgba(255,209,102,0.8))';
}

export function BorderBeam({
  variant = 'pink',
  className,
}: {
  variant?: 'pink' | 'purple';
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn('border-beam-frame', className)}
      style={{ backgroundImage: getBorderBeamGradient(variant) }}
    />
  );
}
