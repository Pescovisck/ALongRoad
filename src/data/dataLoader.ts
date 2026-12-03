import {
  assignRegion,
  CDN_MEDIA_URL,
  DATA_BASE_URL,
  gameToLngLat,
} from '../config/mapConfig';
import { resolveCategoryColor } from '../config/markerColors';
import type {
  DistrictLabel,
  GameMarker,
  LoadedMapData,
  MarkerCategory,
} from '../types';

const DEFERRED_VEHICLE_DATASETS = new Set([
  'native-vehicle-spawns',
  'native-additional-vehicle-spawns',
  'native-vehicle-variants',
  'native-vehicle-scene-models',
  'native-excavator-spawns',
]);

interface DatasetManifestEntry {
  id: string;
  path: string;
  mode?: string;
  type?: string;
}

interface RawMarker {
  key: string;
  i18nKey?: string;
  descriptionI18nKey?: string;
  screenshot?: string | string[];
  x?: number;
  y?: number;
  z?: number;
  mapRegion?: string;
  collectible?: boolean;
}

interface RawCategory {
  key: string;
  group?: string;
  icon?: string;
  color?: string;
  scale?: number;
  collectible?: boolean;
  markerNameI18nKey?: string;
  markerDescriptionI18nKey?: string;
  markers?: RawMarker[];
}

interface RawRegionGroup {
  key: string;
  markers?: Array<{
    key: string;
    title: string;
    x: number;
    y: number;
    minZoom?: number;
    maxZoom?: number;
    importance?: string;
  }>;
}

function humanizeKey(raw: string): string {
  return raw
    .replace(/^native_/, '')
    .replace(/^region_/, '')
    .replace(/^world_/, '')
    .replace(/^operation_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function lookupLocale(
  en: Record<string, string>,
  keys: Array<string | undefined>
): string {
  for (const k of keys) {
    if (!k) continue;
    const val = en[k];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return '';
}

function resolveScreenshotUrl(screenshot?: string | string[]): string | null {
  const raw = Array.isArray(screenshot) ? screenshot[0] : screenshot;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    return raw;
  }
  if (raw.startsWith('media/gtavi/')) {
    return `${CDN_MEDIA_URL}${raw.slice('media/gtavi/'.length)}`;
  }
  return `${DATA_BASE_URL}${raw.replace(/^\.\//, '')}`;
}

async function fetchJson<T>(relativePath: string): Promise<T> {
  const url = relativePath.startsWith('http')
    ? relativePath
    : `${DATA_BASE_URL}${relativePath}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${relativePath}`);
  }
  return (await res.json()) as T;
}

function ingestDatasets(
  datasetResults: Array<{ id: string; data: unknown; isVehicleSpawn: boolean }>,
  en: Record<string, string>,
  categoriesByKey: Map<string, MarkerCategory>,
  markersById: Map<string, GameMarker>
): void {
  for (const { data, isVehicleSpawn } of datasetResults) {
    if (!Array.isArray(data)) continue;

    for (const rawCat of data as RawCategory[]) {
      if (!rawCat || !rawCat.key || !Array.isArray(rawCat.markers)) continue;

      const catKey = rawCat.key;
      const groupKey = rawCat.group || 'other';
      const catName =
        lookupLocale(en, [
          `base.${catKey}.name`,
          `categories.${catKey}`,
          `ui.categories.${catKey}`,
          catKey,
        ]) || humanizeKey(catKey);
      const groupName =
        lookupLocale(en, [
          `ui.groups.${groupKey}`,
          `groups.${groupKey}`,
          `categories.${groupKey}`,
          `base.${groupKey}.name`,
        ]) || humanizeKey(groupKey);

      const isVehicleCatalogGroup =
        isVehicleSpawn || groupKey.startsWith('native_vehicle_');
      const resolvedColor = resolveCategoryColor(catKey, groupKey, rawCat.color);
      let cat = categoriesByKey.get(catKey);
      if (!cat) {
        cat = {
          key: catKey,
          name: catName,
          groupKey,
          groupName,
          icon: rawCat.icon || 'standout_vehicles_blip',
          color: resolvedColor,
          collectible: Boolean(rawCat.collectible),
          markers: [],
          isVehicleSpawn: isVehicleCatalogGroup,
        };
        categoriesByKey.set(catKey, cat);
      } else {
        if (!cat.color) cat.color = resolvedColor;
        cat.isVehicleSpawn = cat.isVehicleSpawn || isVehicleCatalogGroup;
      }

      const defaultCatDesc = lookupLocale(en, [
        rawCat.markerDescriptionI18nKey
          ? `base.${rawCat.markerDescriptionI18nKey}.desc`
          : undefined,
        rawCat.markerDescriptionI18nKey
          ? `base.${rawCat.markerDescriptionI18nKey}.name`
          : undefined,
        `base.${catKey}.desc`,
      ]);

      for (const rawM of rawCat.markers) {
        if (
          !rawM ||
          !rawM.key ||
          typeof rawM.x !== 'number' ||
          typeof rawM.y !== 'number' ||
          !Number.isFinite(rawM.x) ||
          !Number.isFinite(rawM.y)
        ) {
          continue;
        }
        if (rawM.mapRegion && rawM.mapRegion !== 'main') continue;

        const id = `${catKey}::${rawM.key}`;
        if (markersById.has(id)) continue;

        const i18nBase = rawM.i18nKey || rawM.key;
        const markerName =
          lookupLocale(en, [
            `base.${i18nBase}.name`,
            `base.${rawM.key}.name`,
            rawCat.markerNameI18nKey
              ? `base.${rawCat.markerNameI18nKey}.name`
              : undefined,
            i18nBase !== rawM.key ? i18nBase : undefined,
          ]) || cat.name;

        const description =
          lookupLocale(en, [
            rawM.descriptionI18nKey
              ? `base.${rawM.descriptionI18nKey}.desc`
              : undefined,
            rawM.descriptionI18nKey
              ? `base.${rawM.descriptionI18nKey}.name`
              : undefined,
            `base.${i18nBase}.desc`,
            `base.${rawM.key}.desc`,
          ]) || defaultCatDesc;

        const hint = lookupLocale(en, [
          `base.${i18nBase}.hint`,
          `base.${rawM.key}.hint`,
        ]);

        const [lng, lat] = gameToLngLat(rawM.x, rawM.y);
        const region = assignRegion(rawM.x, rawM.y);

        const uniqueTitle =
          catKey === 'native_reading_collectibles'
            ? markerName.replace(/\s+\([^)]+\)$/, '').trim()
            : null;

        const marker: GameMarker = {
          id,
          key: rawM.key,
          categoryKey: catKey,
          groupKey,
          name: markerName,
          description,
          hint,
          icon: cat.icon,
          color: cat.color,
          scale: rawCat.scale ?? 0.46875,
          collectible:
            rawM.collectible !== undefined
              ? Boolean(rawM.collectible)
              : cat.collectible,
          x: rawM.x,
          y: rawM.y,
          z: typeof rawM.z === 'number' ? rawM.z : 0,
          lng,
          lat,
          screenshotUrl: resolveScreenshotUrl(rawM.screenshot),
          regionId: region.regionId,
          regionName: region.regionName,
          zoneId: region.zoneId,
          zoneName: region.zoneName,
          uniqueTitle,
        };

        cat.markers.push(marker);
        markersById.set(id, marker);
      }
    }
  }
}

let cachedLocale: Record<string, string> = {};
let cachedManifest: DatasetManifestEntry[] = [];

export async function loadCoreMapData(
  onProgress?: (loaded: number, total: number) => void
): Promise<LoadedMapData> {
  const [manifestJson, enJson, regionsJson] = await Promise.all([
    fetchJson<{ datasets: DatasetManifestEntry[] }>('data/datasets.json'),
    fetchJson<Record<string, string>>('locales/en.json'),
    fetchJson<RawRegionGroup[]>('data/gtavi/regions.json'),
  ]);

  cachedLocale = enJson;
  cachedManifest = manifestJson.datasets || [];

  const coreEntries = cachedManifest.filter(
    (d) => !DEFERRED_VEHICLE_DATASETS.has(d.id)
  );

  let done = 0;
  const total = coreEntries.length;
  onProgress?.(0, total);

  const datasetResults = await Promise.all(
    coreEntries.map(async (entry) => {
      try {
        const data = await fetchJson<unknown>(entry.path);
        return { id: entry.id, data, isVehicleSpawn: false };
      } catch (err) {
        console.warn(`Failed to load dataset ${entry.id}:`, err);
        return { id: entry.id, data: null, isVehicleSpawn: false };
      } finally {
        done += 1;
        onProgress?.(done, total);
      }
    })
  );

  const categoriesByKey = new Map<string, MarkerCategory>();
  const markersById = new Map<string, GameMarker>();

  ingestDatasets(datasetResults, enJson, categoriesByKey, markersById);

  const categories = Array.from(categoriesByKey.values()).filter(
    (c) => c.markers.length > 0
  );
  const markers = Array.from(markersById.values());

  const districts: DistrictLabel[] = [];
  if (Array.isArray(regionsJson)) {
    for (const grp of regionsJson) {
      for (const m of grp.markers || []) {
        const [lng, lat] = gameToLngLat(m.x, m.y);
        districts.push({
          key: m.key,
          title: m.title,
          x: m.x,
          y: m.y,
          lng,
          lat,
          minZoom: m.minZoom ?? 8,
          maxZoom: m.maxZoom ?? 17,
          importance: m.importance === 'major' ? 'major' : 'minor',
        });
      }
    }
  }

  return {
    categories,
    categoriesByKey,
    markers,
    markersById,
    districts,
    vehicleSpawnsLoaded: false,
  };
}

export async function loadDeferredVehicleSpawns(
  existing: LoadedMapData
): Promise<LoadedMapData> {
  if (existing.vehicleSpawnsLoaded) return existing;

  const entries = cachedManifest.filter((d) =>
    DEFERRED_VEHICLE_DATASETS.has(d.id)
  );
  const datasetResults = await Promise.all(
    entries.map(async (entry) => {
      try {
        const data = await fetchJson<unknown>(entry.path);
        return { id: entry.id, data, isVehicleSpawn: true };
      } catch (err) {
        console.warn(`Failed to load vehicle dataset ${entry.id}:`, err);
        return { id: entry.id, data: null, isVehicleSpawn: true };
      }
    })
  );

  ingestDatasets(
    datasetResults,
    cachedLocale,
    existing.categoriesByKey,
    existing.markersById
  );

  return {
    ...existing,
    categories: Array.from(existing.categoriesByKey.values()).filter(
      (c) => c.markers.length > 0
    ),
    markers: Array.from(existing.markersById.values()),
    vehicleSpawnsLoaded: true,
  };
}
