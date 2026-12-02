import type { MapStyleId, ZoneId } from '../types';

export const DATA_BASE_URL = 'https://jeanropke.github.io/GTAVIMap/';
export const CDN_ASSETS_URL = 'https://map-tiles.b-cdn.net/assets/gtavi/';
export const CDN_MEDIA_URL = 'https://map-tiles.b-cdn.net/media/gtavi/';

// Map projection constants aligning Leonida game-world coordinates to Web Mercator tiles
export const PROJECTION = {
  baseZoom: 8,
  origin: [127, 127] as const,
  left: -15872,
  top: 13312,
  size: 24576,
};

export const MAP_BOUNDS: [[number, number], [number, number]] = [
  [-1.40625, 0],
  [0, 1.4061088354351563],
];

export const MAP_CENTER: [number, number] = [-0.66138746088336, 0.41644054243316];
export const MIN_ZOOM = 8;
export const MAX_ZOOM = 17;
export const TILE_MAX_ZOOM = 17;

export const TILESETS: Record<
  MapStyleId,
  { name: string; pmtilesUrl: string; backgroundColor: string }
> = {
  day: {
    name: 'Day',
    pmtilesUrl: `pmtiles://${CDN_ASSETS_URL}day.pmtiles/{z}/{x}/{y}`,
    backgroundColor: '#549cb4',
  },
  night: {
    name: 'Night',
    pmtilesUrl: `pmtiles://${CDN_ASSETS_URL}night_v2.pmtiles/{z}/{x}/{y}`,
    backgroundColor: '#272962',
  },
};

export function gameToLngLat(x: number, y: number): [number, number] {
  const n = 2 ** PROJECTION.baseZoom;
  const u = (PROJECTION.origin[0] + (x - PROJECTION.left) / PROJECTION.size) / n;
  const v = (PROJECTION.origin[1] + (PROJECTION.top - y) / PROJECTION.size) / n;
  const lng = u * 360 - 180;
  const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * v))) * (180 / Math.PI);
  return [lng, lat];
}

export function lngLatToGame(lng: number, lat: number): [number, number] {
  const n = 2 ** PROJECTION.baseZoom;
  const v = (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2;
  const x = PROJECTION.left + (((lng + 180) / 360) * n - PROJECTION.origin[0]) * PROJECTION.size;
  const y = PROJECTION.top - (v * n - PROJECTION.origin[1]) * PROJECTION.size;
  return [x, y];
}

export function gameDistance(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function compassBearing(ax: number, ay: number, bx: number, by: number): string {
  const dx = bx - ax;
  const dy = by - ay;
  if (Math.hypot(dx, dy) < 1) return 'Here';
  // Game world: +X is East, +Y is North
  const angleDeg = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(angleDeg / 45) % 8];
}

export function formatDistance(distMeters: number): string {
  if (distMeters >= 1000) {
    return `${(distMeters / 1000).toFixed(2)} km`;
  }
  return `${Math.round(distMeters)} m`;
}

export interface MajorRegion {
  id: string;
  name: string;
  x: number;
  y: number;
  zoneId: ZoneId;
  zoneName: string;
}

export const MAJOR_REGIONS: MajorRegion[] = [
  {
    id: 'vice_city',
    name: 'Vice City',
    x: -673,
    y: -391,
    zoneId: 'vice_metro',
    zoneName: 'Vice City & Vice Beach',
  },
  {
    id: 'vice_beach',
    name: 'Vice Beach',
    x: 1354,
    y: 889,
    zoneId: 'vice_metro',
    zoneName: 'Vice City & Vice Beach',
  },
  {
    id: 'leonida_keys',
    name: 'Leonida Keys',
    x: -2510,
    y: -5759,
    zoneId: 'south_keys',
    zoneName: 'Leonida Keys & Grassrivers',
  },
  {
    id: 'grassrivers',
    name: 'Grassrivers',
    x: -3601,
    y: -4430,
    zoneId: 'south_keys',
    zoneName: 'Leonida Keys & Grassrivers',
  },
  {
    id: 'port_gellhorn',
    name: 'Port Gellhorn',
    x: -6501,
    y: 3968,
    zoneId: 'west_gellhorn',
    zoneName: 'Port Gellhorn & Ambrosia',
  },
  {
    id: 'ambrosia',
    name: 'Ambrosia',
    x: -2852,
    y: 3901,
    zoneId: 'west_gellhorn',
    zoneName: 'Port Gellhorn & Ambrosia',
  },
  {
    id: 'mount_kalaga',
    name: 'Mount Kalaga',
    x: -3572,
    y: 6615,
    zoneId: 'north_kalaga',
    zoneName: 'Mount Kalaga National Park',
  },
];

export const SWEEP_ZONES: { id: ZoneId; name: string; desc: string }[] = [
  {
    id: 'vice_metro',
    name: 'Vice City & Vice Beach',
    desc: 'Dense urban & beachfront cluster (cards, hoops, WAiNK, styles, flamingos)',
  },
  {
    id: 'south_keys',
    name: 'Leonida Keys & Grassrivers',
    desc: 'Southern islands & wetlands sweep',
  },
  {
    id: 'west_gellhorn',
    name: 'Port Gellhorn & Ambrosia',
    desc: 'Western coast & Lake Leonida / industrial sweep',
  },
  {
    id: 'north_kalaga',
    name: 'Mount Kalaga National Park',
    desc: 'Northern wilderness & mountain sweep',
  },
];

export function assignRegion(x: number, y: number): {
  regionId: string;
  regionName: string;
  zoneId: ZoneId;
  zoneName: string;
} {
  let best = MAJOR_REGIONS[0];
  let bestDist = Infinity;
  for (const r of MAJOR_REGIONS) {
    const d = Math.hypot(x - r.x, y - r.y);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return {
    regionId: best.id,
    regionName: best.name,
    zoneId: best.zoneId,
    zoneName: best.zoneName,
  };
}
