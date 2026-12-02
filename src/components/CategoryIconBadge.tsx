import { useEffect, useState } from 'react';
import { getMarkerIconUrl } from '../config/markerColors';
import { getCachedTintedIconUrl, getTintedIconDataUrl } from '../lib/iconTint';

export function CategoryIconBadge({
  icon,
  color,
  size = 'md',
}: {
  icon: string;
  color?: string | null;
  size?: 'xs' | 'sm' | 'md';
}) {
  const safeColor =
    color && /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : '#e879f9';

  const [src, setSrc] = useState<string>(
    () => getCachedTintedIconUrl(icon, safeColor) ?? getMarkerIconUrl(icon),
  );

  useEffect(() => {
    let active = true;
    const cached = getCachedTintedIconUrl(icon, safeColor);
    if (cached) {
      setSrc(cached);
      return;
    }

    setSrc(getMarkerIconUrl(icon));
    void getTintedIconDataUrl(icon, safeColor).then((tinted) => {
      if (active) setSrc(tinted);
    });

    return () => {
      active = false;
    };
  }, [icon, safeColor]);

  const sizeClass =
    size === 'xs'
      ? 'cat-icon-badge cat-icon-badge--xs'
      : size === 'sm'
        ? 'cat-icon-badge cat-icon-badge--sm'
        : 'cat-icon-badge';

  return (
    <span className={sizeClass}>
      <img src={src} alt="" loading="lazy" />
    </span>
  );
}
