import {
  assignRegion,
  CDN_MEDIA_URL,
  DATA_BASE_URL,
  gameToLngLat,
} from '../config/mapConfig';
import { resolveCategoryColor } from '../config/markerColors';
import {
  ACHIEVEMENT_CATEGORY_KEY,
  getTrophyMarkerId,
  PINNED_TROPHIES,
} from './trophiesData';
import type {
  DistrictLabel,
  GameMarker,
  LoadedMapData,
  MarkerCategory,
  MarkerSubItem,
} from '../types';

const GTADB_LANDMARKS_URL =
  'https://raw.githubusercontent.com/rolux/gtadb.org/main/map/data/6/landmarks.json';
const GTADB_PHOTO_BASE_URL =
  'https://raw.githubusercontent.com/rolux/gtadb.org/main/map/photos/6/';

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

interface RawChecklistItem {
  key: string;
  label?: string;
  labelI18nKey?: string;
  level?: number;
  parTimeMs?: number;
}

interface RawChecklistGroup {
  key: string;
  kind?: string;
  items?: RawChecklistItem[];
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
  missionKeys?: string[];
  checklist?: RawChecklistGroup[];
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

function parseMarkerSubItems(
  rawChecklist: RawChecklistGroup[] | undefined,
  en: Record<string, string>
): MarkerSubItem[] | undefined {
  if (!Array.isArray(rawChecklist) || rawChecklist.length === 0) return undefined;
  const primaryGroup =
    rawChecklist.find((g) => g.kind === 'missions' && g.items?.length) ||
    rawChecklist.find((g) => Array.isArray(g.items) && g.items.length > 0);
  if (!primaryGroup?.items?.length) return undefined;

  const challengeGroup = rawChecklist.find(
    (g) => g.kind === 'challenges' && g.items?.length
  );
  const parByLevel = new Map<number, number>();
  const parByIndex: Array<number | undefined> = [];
  if (challengeGroup?.items) {
    for (const c of challengeGroup.items) {
      parByIndex.push(typeof c.parTimeMs === 'number' ? c.parTimeMs : undefined);
      if (typeof c.level === 'number' && typeof c.parTimeMs === 'number') {
        parByLevel.set(c.level, c.parTimeMs);
      }
    }
  }

  return primaryGroup.items.map((item, idx) => {
    const resolvedLabel =
      lookupLocale(en, [
        item.labelI18nKey,
        item.labelI18nKey ? `base.${item.labelI18nKey}.name` : undefined,
        item.key ? `base.${item.key}.name` : undefined,
      ]) ||
      (item.label && item.label.trim()) ||
      humanizeKey(item.key);
    const parTimeMs =
      typeof item.parTimeMs === 'number'
        ? item.parTimeMs
        : typeof item.level === 'number'
          ? parByLevel.get(item.level)
          : parByIndex[idx];
    return {
      key: item.key,
      label: resolvedLabel,
      kind: primaryGroup.kind,
      parTimeMs,
    };
  });
}

const VAULT_RADIO_DESC =
  'Unique Playlist (1/2) — The Vault Radio secret station. Scan any 1 of 3 posters inside The Vault nightclub (Downtown) with the WAiNK app to unlock.';
const SNIPER_MIXTAPE_DESC =
  'Unique Playlist (2/2) — "The Sniper of La Perle" (Sniper de la Perle) 40-min mixtape hosted by Kodak Black & Michaël Brun. Scan all 4 posters (La Perle & Crosstown) with WAiNK to unlock under Radio > On Demand.';

const PLAYLIST_MARKER_OVERRIDES: Record<
  string,
  { name: string; description: string }
> = {
  playlist_01: {
    name: 'The Vault Radio (Playlist) — Top of Stairs',
    description: VAULT_RADIO_DESC,
  },
  playlist_02: {
    name: 'The Vault Radio (Playlist) — Entrance Hall',
    description: VAULT_RADIO_DESC,
  },
  playlist_03: {
    name: 'The Vault Radio (Playlist) — Behind DJ Booth',
    description: VAULT_RADIO_DESC,
  },
  playlist_04: {
    name: 'Sniper de la Perle (Mixtape) — Jack of Hearts',
    description: `${SNIPER_MIXTAPE_DESC} (If "Watch the Real Dimez" triggers here, finish it first then return.)`,
  },
  playlist_05: {
    name: 'Sniper de la Perle (Mixtape) — Drip Drops',
    description: SNIPER_MIXTAPE_DESC,
  },
  playlist_06: {
    name: 'Sniper de la Perle (Mixtape) — Twa Ponya Tattoo',
    description: SNIPER_MIXTAPE_DESC,
  },
  playlist_07: {
    name: "Sniper de la Perle (Mixtape) — Aunt Zola's Soul Food",
    description: SNIPER_MIXTAPE_DESC,
  },
};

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
        catKey === 'native_unique_playlists'
          ? 'Unique Playlists & Mixtapes'
          : lookupLocale(en, [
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
        const playlistOverride =
          catKey === 'native_unique_playlists'
            ? PLAYLIST_MARKER_OVERRIDES[rawM.key]
            : undefined;
        const markerName =
          playlistOverride?.name ||
          lookupLocale(en, [
            `base.${i18nBase}.name`,
            `base.${rawM.key}.name`,
            rawCat.markerNameI18nKey
              ? `base.${rawCat.markerNameI18nKey}.name`
              : undefined,
            i18nBase !== rawM.key ? i18nBase : undefined,
          ]) ||
          cat.name;

        const description =
          playlistOverride?.description ||
          lookupLocale(en, [
            rawM.descriptionI18nKey
              ? `base.${rawM.descriptionI18nKey}.desc`
              : undefined,
            rawM.descriptionI18nKey
              ? `base.${rawM.descriptionI18nKey}.name`
              : undefined,
            `base.${i18nBase}.desc`,
            `base.${rawM.key}.desc`,
          ]) ||
          defaultCatDesc;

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
        const subItems = parseMarkerSubItems(rawM.checklist, en);
        const missionCount =
          Array.isArray(rawM.missionKeys) && rawM.missionKeys.length > 0
            ? rawM.missionKeys.length
            : undefined;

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
          missionCount,
          subItems,
          source: 'gtavimap',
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

  // Inject synthetic toggleable layer for the 8 location-based trophies/achievements
  if (PINNED_TROPHIES.length > 0) {
    const achCat: MarkerCategory = {
      key: ACHIEVEMENT_CATEGORY_KEY,
      name: 'Trophy & Achievement Spots',
      groupKey: 'easter_eggs',
      groupName: 'Easter Eggs',
      icon: 'easter_eggs_blip',
      color: '#ffd166',
      collectible: true,
      markers: [],
    };
    for (const trophy of PINNED_TROPHIES) {
      const loc = trophy.mapLocation!;
      const [lng, lat] = gameToLngLat(loc.x, loc.y);
      const region = assignRegion(loc.x, loc.y);
      const tierLabel =
        trophy.tier.charAt(0).toUpperCase() + trophy.tier.slice(1);
      const marker: GameMarker = {
        id: getTrophyMarkerId(trophy.id),
        key: trophy.id,
        categoryKey: ACHIEVEMENT_CATEGORY_KEY,
        groupKey: 'easter_eggs',
        name: trophy.name,
        description: `${tierLabel} Trophy${trophy.hidden ? ' (Hidden)' : ''} • ${loc.placeName} — ${trophy.description}`,
        hint: loc.hint,
        icon: 'easter_eggs_blip',
        color: '#ffd166',
        scale: 0.52,
        collectible: true,
        x: loc.x,
        y: loc.y,
        z: loc.z ?? 0,
        lng,
        lat,
        screenshotUrl: null,
        regionId: region.regionId,
        regionName: region.regionName,
        zoneId: region.zoneId,
        zoneName: region.zoneName,
        uniqueTitle: null,
        source: 'gtavimap',
      };
      achCat.markers.push(marker);
      markersById.set(marker.id, marker);
    }
    categoriesByKey.set(ACHIEVEMENT_CATEGORY_KEY, achCat);
  }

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
    gtadbLandmarksLoaded: false,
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

const GTADB_CATEGORY_DEFS: Record<string, { key: string; name: string }> = {
  gtadb_enterable: { key: 'gtadb_enterable', name: 'Enterable Interiors' },
  gtadb_hotels: { key: 'gtadb_hotels', name: 'Hotels & Resorts' },
  gtadb_food_leisure: {
    key: 'gtadb_food_leisure',
    name: 'Dining, Bars & Leisure',
  },
  gtadb_retail: { key: 'gtadb_retail', name: 'Retail & Shops' },
  gtadb_transport: {
    key: 'gtadb_transport',
    name: 'Transit & Infrastructure',
  },
  gtadb_nature_landmarks: {
    key: 'gtadb_nature_landmarks',
    name: 'Landmarks, Parks & Civic',
  },
  gtadb_other: { key: 'gtadb_other', name: 'Other Named Places' },
};

function classifyGtadbTags(tags: string[]): { key: string; name: string } {
  const tagSet = new Set(tags);
  if (tagSet.has('enterable')) return GTADB_CATEGORY_DEFS.gtadb_enterable;
  if (tagSet.has('hotel')) return GTADB_CATEGORY_DEFS.gtadb_hotels;
  if (
    tagSet.has('restaurant') ||
    tagSet.has('#food') ||
    tagSet.has('leisure') ||
    tagSet.has('events')
  ) {
    return GTADB_CATEGORY_DEFS.gtadb_food_leisure;
  }
  if (
    tagSet.has('retail') ||
    tagSet.has('#clothes') ||
    tagSet.has('#supermarket') ||
    tagSet.has('#gas')
  ) {
    return GTADB_CATEGORY_DEFS.gtadb_retail;
  }
  if (
    tagSet.has('transportation') ||
    tagSet.has('#bus') ||
    tagSet.has('utilities') ||
    tagSet.has('industrial')
  ) {
    return GTADB_CATEGORY_DEFS.gtadb_transport;
  }
  if (
    tagSet.has('landmark') ||
    tagSet.has('natural') ||
    tagSet.has('government') ||
    tagSet.has('public')
  ) {
    return GTADB_CATEGORY_DEFS.gtadb_nature_landmarks;
  }
  return GTADB_CATEGORY_DEFS.gtadb_other;
}

export async function loadDeferredGtadbLandmarks(
  existing: LoadedMapData
): Promise<LoadedMapData> {
  if (existing.gtadbLandmarksLoaded) return existing;

  const rawLandmarks = await fetchJson<Record<string, unknown>>(GTADB_LANDMARKS_URL);
  const categoriesByKey = new Map(existing.categoriesByKey);
  const markersById = new Map(existing.markersById);
  const groupKey = 'gtadb_landmarks';
  const groupName = 'GTADB Landmarks (CC BY 4.0)';

  for (const [landmarkId, rawTuple] of Object.entries(rawLandmarks)) {
    if (!Array.isArray(rawTuple)) continue;
    const [fullName, coords, photoDims, realWorld, , , rawTags] = rawTuple as [
      unknown,
      unknown,
      unknown,
      unknown,
      unknown,
      unknown,
      unknown,
    ];
    if (typeof fullName !== 'string') continue;
    const trimmedName = fullName.trim();
    if (!trimmedName || trimmedName.startsWith('?')) continue;

    if (!Array.isArray(coords) || coords.length < 2) continue;
    const [x, y] = coords as [unknown, unknown];
    if (
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      !Number.isFinite(x) ||
      !Number.isFinite(y)
    ) {
      continue;
    }

    const tags = Array.isArray(rawTags)
      ? rawTags.filter((t): t is string => typeof t === 'string')
      : [];
    if (tags.includes('unconfirmed') || tags.includes('demolished')) continue;

    const catDef = classifyGtadbTags(tags);
    const id = `gtadb::${landmarkId}`;
    if (markersById.has(id)) continue;

    let cat = categoriesByKey.get(catDef.key);
    if (!cat) {
      cat = {
        key: catDef.key,
        name: catDef.name,
        groupKey,
        groupName,
        icon: 'landmarks_blip',
        color: resolveCategoryColor(catDef.key, groupKey),
        collectible: false,
        markers: [],
        isGtadbLandmark: true,
      };
      categoriesByKey.set(catDef.key, cat);
    }

    const commaIdx = trimmedName.indexOf(',');
    const name = commaIdx >= 0 ? trimmedName.slice(0, commaIdx).trim() : trimmedName;
    const address = commaIdx >= 0 ? trimmedName.slice(commaIdx + 1).trim() : '';
    const displayTags = tags.filter(
      (t) => !t.startsWith('//') && !t.startsWith('#') && !/^l\d+$/i.test(t)
    );
    const descParts: string[] = [];
    if (address) descParts.push(address);
    if (displayTags.length > 0) {
      descParts.push(`Tags: ${displayTags.join(', ')}`);
    }

    const [lng, lat] = gameToLngLat(x, y);
    const region = assignRegion(x, y);
    const screenshotUrl =
      Array.isArray(photoDims) && photoDims.length > 0
        ? `${GTADB_PHOTO_BASE_URL}${encodeURIComponent(landmarkId)},ig.jpg`
        : null;
    const realWorldRef =
      typeof realWorld === 'string' && realWorld.trim()
        ? realWorld.trim()
        : undefined;

    const marker: GameMarker = {
      id,
      key: landmarkId,
      categoryKey: catDef.key,
      groupKey,
      name,
      description: descParts.join(' • '),
      hint: '',
      icon: cat.icon,
      color: cat.color,
      scale: 0.46875,
      collectible: false,
      x,
      y,
      z: 0,
      lng,
      lat,
      screenshotUrl,
      regionId: region.regionId,
      regionName: region.regionName,
      zoneId: region.zoneId,
      zoneName: region.zoneName,
      uniqueTitle: null,
      source: 'gtadb',
      realWorldRef,
    };

    cat.markers.push(marker);
    markersById.set(id, marker);
  }

  return {
    ...existing,
    categoriesByKey,
    categories: Array.from(categoriesByKey.values()).filter(
      (c) => c.markers.length > 0
    ),
    markersById,
    markers: Array.from(markersById.values()),
    gtadbLandmarksLoaded: true,
  };
}
