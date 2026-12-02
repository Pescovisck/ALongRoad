import { getMarkerIconUrl } from '../config/markerColors';

const imageLoadCache = new Map<string, Promise<HTMLImageElement | null>>();
const tintedDataUrlCache = new Map<string, string>();
const inFlightTintCache = new Map<string, Promise<string>>();

function parseHexColor(hex: string): [number, number, number] {
  const normalized = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#e879f9';
  return [
    parseInt(normalized.slice(1, 3), 16),
    parseInt(normalized.slice(3, 5), 16),
    parseInt(normalized.slice(5, 7), 16),
  ];
}

function loadIconImage(iconName: string): Promise<HTMLImageElement | null> {
  const existing = imageLoadCache.get(iconName);
  if (existing) return existing;

  const url = getMarkerIconUrl(iconName);
  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });

  imageLoadCache.set(iconName, promise);
  return promise;
}

/**
 * Renders a category-tinted canvas from a sprite image, automatically detecting
 * borderless flat-white silhouettes and synthesizing a crisp `#0b0712` outline
 * to match sprites that ship with baked-in outlines.
 */
export function renderTintedIconCanvas(
  img: HTMLImageElement,
  colorHex: string,
  options?: { addShadow?: boolean }
): HTMLCanvasElement | null {
  const w = img.naturalWidth || img.width || 64;
  const h = img.naturalHeight || img.height || 64;
  if (!w || !h) return null;

  const tmpCanvas = document.createElement('canvas');
  tmpCanvas.width = w;
  tmpCanvas.height = h;
  const tmpCtx = tmpCanvas.getContext('2d', { willReadFrequently: true });
  if (!tmpCtx) return null;

  tmpCtx.drawImage(img, 0, 0, w, h);

  let imgData: ImageData;
  try {
    imgData = tmpCtx.getImageData(0, 0, w, h);
  } catch {
    return null;
  }

  const px = imgData.data;
  let maxSpread = 0;
  let edgeTotal = 0;
  let edgeDark = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const a = px[idx + 3];
      if (a <= 64) continue;

      const r = px[idx];
      const g = px[idx + 1];
      const b = px[idx + 2];
      const spread = Math.max(r, g, b) - Math.min(r, g, b);
      if (spread > maxSpread) maxSpread = spread;

      if (a > 128) {
        const touchesBorder =
          x === 0 ||
          y === 0 ||
          x === w - 1 ||
          y === h - 1 ||
          px[((y - 1) * w + x) * 4 + 3] < 96 ||
          px[((y + 1) * w + x) * 4 + 3] < 96 ||
          px[(y * w + (x - 1)) * 4 + 3] < 96 ||
          px[(y * w + (x + 1)) * 4 + 3] < 96;

        if (touchesBorder) {
          edgeTotal++;
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (lum < 90) edgeDark++;
        }
      }
    }
  }

  const needsOutline = edgeTotal > 0 && edgeDark / edgeTotal < 0.35;

  if (maxSpread < 28) {
    const [tr, tg, tb] = parseHexColor(colorHex);
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] === 0) continue;
      px[i] = Math.round((px[i] * tr) / 255);
      px[i + 1] = Math.round((px[i + 1] * tg) / 255);
      px[i + 2] = Math.round((px[i + 2] * tb) / 255);
    }
    tmpCtx.putImageData(imgData, 0, 0);
  }

  let spriteCanvas: HTMLCanvasElement = tmpCanvas;

  if (needsOutline) {
    const strokeRadius = Math.max(2, Math.min(6, Math.round(Math.max(w, h) * 0.055)));
    const outlinePad = strokeRadius + 1;

    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = w;
    maskCanvas.height = h;
    const maskCtx = maskCanvas.getContext('2d');
    if (maskCtx) {
      maskCtx.drawImage(tmpCanvas, 0, 0);
      maskCtx.globalCompositeOperation = 'source-in';
      maskCtx.fillStyle = '#0b0712';
      maskCtx.fillRect(0, 0, w, h);

      const outlinedCanvas = document.createElement('canvas');
      outlinedCanvas.width = w + outlinePad * 2;
      outlinedCanvas.height = h + outlinePad * 2;
      const outCtx = outlinedCanvas.getContext('2d');
      if (outCtx) {
        for (let i = 0; i < 16; i++) {
          const angle = (i * Math.PI * 2) / 16;
          outCtx.drawImage(
            maskCanvas,
            outlinePad + Math.cos(angle) * strokeRadius,
            outlinePad + Math.sin(angle) * strokeRadius
          );
        }
        const innerRadius = strokeRadius * 0.55;
        for (let i = 0; i < 8; i++) {
          const angle = (i * Math.PI * 2) / 8;
          outCtx.drawImage(
            maskCanvas,
            outlinePad + Math.cos(angle) * innerRadius,
            outlinePad + Math.sin(angle) * innerRadius
          );
        }
        outCtx.drawImage(tmpCanvas, outlinePad, outlinePad);
        spriteCanvas = outlinedCanvas;
      }
    }
  }

  if (!options?.addShadow) {
    return spriteCanvas;
  }

  const pad = 6;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = spriteCanvas.width + pad * 2;
  outCanvas.height = spriteCanvas.height + pad * 2;
  const shadowCtx = outCanvas.getContext('2d');
  if (!shadowCtx) return spriteCanvas;

  shadowCtx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  shadowCtx.shadowBlur = 5;
  shadowCtx.shadowOffsetX = 0;
  shadowCtx.shadowOffsetY = 1;
  shadowCtx.drawImage(spriteCanvas, pad, pad);
  return outCanvas;
}

/** Synchronously returns a previously generated tinted icon data URL if cached. */
export function getCachedTintedIconUrl(iconName: string, colorHex: string): string | null {
  return tintedDataUrlCache.get(`${iconName}:${colorHex.toLowerCase()}`) ?? null;
}

/**
 * Generates (and caches) a borderless color-tinted PNG data URL for monochrome
 * marker sprites (with outline synthesis when needed) while leaving
 * pre-colored sprites (like flamingos) untouched.
 */
export async function getTintedIconDataUrl(iconName: string, colorHex: string): Promise<string> {
  const safeHex = /^#[0-9a-f]{6}$/i.test(colorHex) ? colorHex.toLowerCase() : '#e879f9';
  const cacheKey = `${iconName}:${safeHex}`;
  const cached = tintedDataUrlCache.get(cacheKey);
  if (cached) return cached;

  const inFlight = inFlightTintCache.get(cacheKey);
  if (inFlight) return inFlight;

  const fallbackUrl = getMarkerIconUrl(iconName);

  const promise = (async () => {
    const img = await loadIconImage(iconName);
    if (!img || !img.naturalWidth || !img.naturalHeight) {
      return fallbackUrl;
    }

    try {
      const canvas = renderTintedIconCanvas(img, safeHex, { addShadow: false });
      if (!canvas) return fallbackUrl;
      const dataUrl = canvas.toDataURL('image/png');
      tintedDataUrlCache.set(cacheKey, dataUrl);
      return dataUrl;
    } catch {
      return fallbackUrl;
    } finally {
      inFlightTintCache.delete(cacheKey);
    }
  })();

  inFlightTintCache.set(cacheKey, promise);
  return promise;
}
