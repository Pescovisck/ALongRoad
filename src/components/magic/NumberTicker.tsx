import { useEffect, useRef, useState } from 'react';

export function NumberTicker({
  value,
  decimals = 1,
  suffix = '%',
  className = '',
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    const startVal = currentRef.current;
    const targetVal = value;
    if (Math.abs(targetVal - startVal) < 0.01) {
      currentRef.current = targetVal;
      setDisplay(targetVal);
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      currentRef.current = targetVal;
      setDisplay(targetVal);
      return;
    }

    const duration = 380;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startVal + (targetVal - startVal) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        raf = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = targetVal;
        setDisplay(targetVal);
      }
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className={className}>
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}
