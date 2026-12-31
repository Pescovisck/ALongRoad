import {
  CARD_SET_CATEGORIES,
  CHECKLIST_REQUIREMENTS,
  GANG_OP_CATEGORIES,
  SNIPER_MIXTAPE_MARKER_KEYS,
  STORY_MISSIONS,
  VAULT_PLAYLIST_MARKER_KEYS,
  VIDEO_GAME_ITEMS,
} from '../data/checklistData';
import type {
  AppState,
  CardSetProgress,
  ChecklistRequirementDef,
  CustomPin,
  GameMarker,
  LoadedMapData,
  ProgressSnapshot,
  RequirementProgress,
  TravelMode,
} from '../types';

function sanitizeTravelMode(raw: unknown): TravelMode {
  return raw === 'car' || raw === 'heli' || raw === 'boat' || raw === 'auto'
    ? raw
    : 'auto';
}

const STORAGE_KEY = 'gtavi_100_guide_v1';

export function createDefaultState(): AppState {
  const defaultVisible: Record<string, true> = {
    // Show high-interest 100% categories by default so the map immediately looks rich
    big_banks: true,
    native_region_banks: true,
    native_region_payday_loans: true,
    native_cocaine_flamingos: true,
    native_underwater_discoveries: true,
    native_kentons_treasures: true,
    native_meditations: true,
    native_unique_playlists: true,
    top_fun_drones: true,
  };
  for (const gangCat of GANG_OP_CATEGORIES) {
    defaultVisible[gangCat] = true;
  }

  return {
    completedMarkers: {},
    completedSubItems: {},
    completedVaults: {},
    completedMeditationsPartner: {},
    completedMissions: {},
    completedVideoGames: {},
    completedTrophies: {},
    manualCounts: {},
    visibleCategories: defaultVisible,
    customPins: [],
    settings: {
      mapStyle: 'day',
      hideCompleted: false,
      showDistricts: true,
      autoAdvanceCamera: true,
      customStart: null,
      travelMode: 'auto',
    },
  };
}

export function loadState(): AppState {
  const def = createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      completedMarkers: parsed.completedMarkers || {},
      completedSubItems: parsed.completedSubItems || {},
      completedVaults: parsed.completedVaults || {},
      completedMeditationsPartner: parsed.completedMeditationsPartner || {},
      completedMissions: parsed.completedMissions || {},
      completedVideoGames: parsed.completedVideoGames || {},
      completedTrophies: parsed.completedTrophies || {},
      manualCounts: parsed.manualCounts || {},
      visibleCategories: parsed.visibleCategories || def.visibleCategories,
      customPins: Array.isArray(parsed.customPins) ? parsed.customPins : [],
      settings: {
        ...def.settings,
        ...(parsed.settings || {}),
        travelMode: sanitizeTravelMode(parsed.settings?.travelMode),
      },
    };
  } catch {
    return def;
  }
}

let saveTimer: number | null = null;
export function saveStateDebounced(state: AppState): void {
  if (saveTimer !== null) {
    window.clearTimeout(saveTimer);
  }
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('Could not persist state to localStorage:', err);
    }
  }, 150);
}

export function saveStateImmediate(state: AppState): void {
  if (saveTimer !== null) {
    window.clearTimeout(saveTimer);
    saveTimer = null;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Could not persist state to localStorage:', err);
  }
}

/**
 * Returns the primary checklist items for a multi-mission marker (preferring mission items over challenge metadata).
 */
export function getMarkerMissionSubItems(marker: GameMarker) {
  if (!marker.subItems || marker.subItems.length === 0) return [];
  const missions = marker.subItems.filter((s) => !s.kind || s.kind === 'missions');
  return missions.length > 0 ? missions : marker.subItems;
}

/**
 * Computes how many checklist units (1 for normal markers, up to `missionCount` for multi-mission pins) are completed.
 */
export function getMarkerCompletedUnitCount(state: AppState, marker: GameMarker): number {
  if (marker.missionCount && marker.missionCount > 0) {
    if (state.completedMarkers[marker.id]) return marker.missionCount;
    const items = getMarkerMissionSubItems(marker);
    if (items.length === 0) return 0;
    const done = items.filter((s) => Boolean(state.completedSubItems[s.key])).length;
    return Math.min(marker.missionCount, done);
  }
  return state.completedMarkers[marker.id] ? 1 : 0;
}

export function isMarkerCompleted(state: AppState, marker: GameMarker, data?: LoadedMapData | null): boolean {
  if (state.completedMarkers[marker.id]) return true;
  if (marker.subItems && marker.subItems.length > 0) {
    const items = getMarkerMissionSubItems(marker);
    if (items.length > 0 && items.every((s) => Boolean(state.completedSubItems[s.key]))) {
      return true;
    }
  }
  // For reading collectibles, completing any duplicate copy marks that unique title satisfied
  if (marker.uniqueTitle && data) {
    const cat = data.categoriesByKey.get('native_reading_collectibles');
    if (cat) {
      for (const m of cat.markers) {
        if (m.uniqueTitle === marker.uniqueTitle && state.completedMarkers[m.id]) {
          return true;
        }
      }
    }
  }
  return false;
}

export function getRequirementLinkedMarkerCompletedCount(
  req: ChecklistRequirementDef,
  state: AppState,
  data: LoadedMapData | null
): number {
  if (!data) return 0;

  if (req.syncMode === 'vaults') {
    const bigBanks = data.categoriesByKey.get('big_banks');
    if (!bigBanks) return 0;
    return bigBanks.markers.filter((m) => state.completedVaults[m.id]).length;
  }

  if (req.syncMode === 'unique_titles') {
    const seenTitles = new Set<string>();
    const readingCat = data.categoriesByKey.get('native_reading_collectibles');
    if (readingCat) {
      for (const m of readingCat.markers) {
        if (state.completedMarkers[m.id] && m.uniqueTitle) {
          seenTitles.add(m.uniqueTitle);
        }
      }
    }
    let bookSwaps = 0;
    const swapCat = data.categoriesByKey.get('native_book_swaps');
    if (swapCat) {
      bookSwaps = swapCat.markers.filter((m) => state.completedMarkers[m.id]).length;
    }
    return seenTitles.size + bookSwaps;
  }

  if (req.syncMode === 'playlists') {
    const cat = data.categoriesByKey.get('native_unique_playlists');
    if (!cat) return 0;
    const vaultDone = VAULT_PLAYLIST_MARKER_KEYS.some((k) =>
      Boolean(state.completedMarkers[`native_unique_playlists::${k}`])
    );
    const sniperDone = SNIPER_MIXTAPE_MARKER_KEYS.every((k) =>
      Boolean(state.completedMarkers[`native_unique_playlists::${k}`])
    );
    return (vaultDone ? 1 : 0) + (sniperDone ? 1 : 0);
  }

  if (req.syncMode === 'meditations') {
    const medCat = data.categoriesByKey.get('native_meditations');
    if (!medCat) return 0;
    let total = 0;
    for (const m of medCat.markers) {
      if (state.completedMarkers[m.id]) {
        total += state.completedMeditationsPartner[m.id] ? 2 : 1;
      }
    }
    return Math.min(18, total);
  }

  let count = 0;
  for (const catKey of req.categoryKeys) {
    const cat = data.categoriesByKey.get(catKey);
    if (!cat) continue;
    for (const m of cat.markers) {
      // Skip non-collectible venue overview pins so Unique Races counts the exact 40 race missions
      if (req.id === 'unique_races' && !m.collectible && !m.missionCount) continue;
      count += getMarkerCompletedUnitCount(state, m);
    }
  }
  return count;
}

export function computeCardSets(
  state: AppState,
  data: LoadedMapData | null
): CardSetProgress[] {
  const sets: CardSetProgress[] = [];
  for (const catKey of CARD_SET_CATEGORIES) {
    const cat = data?.categoriesByKey.get(catKey);
    const total = cat ? cat.markers.length : 24;
    const completed = cat
      ? cat.markers.filter((m) => state.completedMarkers[m.id]).length
      : 0;
    const remaining = Math.max(0, total - completed);
    sets.push({
      categoryKey: catKey,
      name: cat ? cat.name : catKey.replace('native_cards_', ''),
      completed,
      total,
      remaining,
      isComplete: total > 0 && completed >= total,
      recommendedSkip: false,
    });
  }

  // Rank sets by fewest remaining cards (so complete or smallest sets come first);
  // the 3 sets with the largest remaining count are marked as recommendedSkip.
  const sortedForSkip = [...sets].sort((a, b) => {
    if (a.remaining !== b.remaining) return b.remaining - a.remaining;
    return b.total - a.total;
  });
  const skipSetKeys = new Set(sortedForSkip.slice(0, 3).map((s) => s.categoryKey));
  for (const s of sets) {
    s.recommendedSkip = skipSetKeys.has(s.categoryKey);
  }

  return sets.sort((a, b) => {
    if (a.isComplete !== b.isComplete) return a.isComplete ? -1 : 1;
    if (a.remaining !== b.remaining) return a.remaining - b.remaining;
    return a.name.localeCompare(b.name);
  });
}

export function computeProgress(
  state: AppState,
  data: LoadedMapData | null
): ProgressSnapshot {
  const storyTotalCount = STORY_MISSIONS.length;
  const storyCompletedCount = STORY_MISSIONS.filter(
    (m) => state.completedMissions[m.id]
  ).length;
  const storyPercent = (storyCompletedCount / storyTotalCount) * 50;

  const cardSets = computeCardSets(state, data);
  const completedCardSetsCount = cardSets.filter((s) => s.isComplete).length;

  const requirements = new Map<string, RequirementProgress>();
  let tasksPercent = 0;
  let explorationPercent = 0;
  let discoveryPercent = 0;

  for (const def of CHECKLIST_REQUIREMENTS) {
    let current = 0;

    switch (def.syncMode) {
      case 'markers': {
        const markerCount = getRequirementLinkedMarkerCompletedCount(def, state, data);
        const manualBonus = state.manualCounts[def.id] || 0;
        current = markerCount + manualBonus;
        break;
      }
      case 'vaults':
      case 'unique_titles':
      case 'playlists': {
        current = getRequirementLinkedMarkerCompletedCount(def, state, data);
        break;
      }
      case 'meditations': {
        const markerCount = getRequirementLinkedMarkerCompletedCount(def, state, data);
        const manualBonus = state.manualCounts[def.id] || 0;
        current = markerCount + manualBonus;
        break;
      }
      case 'card_sets': {
        current = completedCardSetsCount;
        break;
      }
      case 'hybrid_optional': {
        const markerCount = getRequirementLinkedMarkerCompletedCount(def, state, data);
        const manual = state.manualCounts[def.id] || 0;
        current = markerCount + manual;
        break;
      }
      case 'video_games': {
        current = VIDEO_GAME_ITEMS.filter((v) => state.completedVideoGames[v.id]).length;
        break;
      }
      case 'manual_count':
      case 'manual_currency': {
        current = state.manualCounts[def.id] || 0;
        break;
      }
    }

    const clamped = Math.min(def.target, Math.max(0, current));
    const percentOf100 = (clamped / def.target) * def.weight;
    const isComplete = current >= def.target;

    requirements.set(def.id, {
      def,
      current,
      target: def.target,
      percentOf100,
      isComplete,
    });

    if (def.section === 'tasks') tasksPercent += percentOf100;
    else if (def.section === 'exploration') explorationPercent += percentOf100;
    else if (def.section === 'discovery') discoveryPercent += percentOf100;
  }

  const totalPercent = Math.min(
    100,
    storyPercent + tasksPercent + explorationPercent + discoveryPercent
  );

  return {
    totalPercent,
    storyPercent,
    storyCompletedCount,
    storyTotalCount,
    tasksPercent,
    explorationPercent,
    discoveryPercent,
    requirements,
    cardSets,
  };
}

export interface BackupEnvelope {
  format: 'gtavi-100-backup';
  version: 1;
  exportedAt: string;
  data: AppState;
}

const KNOWN_STATE_KEYS = [
  'completedMarkers',
  'completedSubItems',
  'completedVaults',
  'completedMeditationsPartner',
  'completedMissions',
  'completedVideoGames',
  'completedTrophies',
  'manualCounts',
  'visibleCategories',
  'customPins',
  'settings',
];

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function sanitizeTrueMap(raw: unknown): Record<string, true> {
  const out: Record<string, true> = {};
  if (!isPlainObject(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (v === true && k.length > 0) {
      out[k] = true;
    }
  }
  return out;
}

function sanitizeManualCounts(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isPlainObject(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      out[k] = v;
    }
  }
  return out;
}

function sanitizeCustomPins(raw: unknown): CustomPin[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomPin[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : null;
    const title = typeof item.title === 'string' && item.title.trim() ? item.title.trim() : 'Map Note';
    const note = typeof item.note === 'string' ? item.note : '';
    const x = item.x;
    const y = item.y;
    const lng = item.lng;
    const lat = item.lat;
    if (
      !id ||
      seen.has(id) ||
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      typeof lng !== 'number' ||
      typeof lat !== 'number' ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(lng) ||
      !Number.isFinite(lat)
    ) {
      continue;
    }
    seen.add(id);
    out.push({
      id,
      title,
      note,
      x,
      y,
      lng,
      lat,
      createdAt:
        typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
          ? item.createdAt
          : Date.now(),
    });
  }
  return out;
}

export function sanitizeAppState(raw: unknown): AppState {
  if (!isPlainObject(raw)) {
    throw new Error('Backup JSON must be an object.');
  }

  let candidate: unknown = raw;
  if (raw.format === 'gtavi-100-backup') {
    if (!isPlainObject(raw.data)) {
      throw new Error('Invalid backup envelope: missing "data" object.');
    }
    candidate = raw.data;
  }

  if (!isPlainObject(candidate)) {
    throw new Error('Invalid backup data structure.');
  }

  const hasKnownKey = KNOWN_STATE_KEYS.some((k) => k in candidate);
  if (!hasKnownKey) {
    throw new Error(
      'Unrecognized JSON format. Expected a GTA VI 100% backup file.'
    );
  }

  const def = createDefaultState();
  const rawSettings = isPlainObject(candidate.settings) ? candidate.settings : {};
  const rawStart = rawSettings.customStart;
  const customStart =
    isPlainObject(rawStart) &&
    typeof rawStart.x === 'number' &&
    typeof rawStart.y === 'number' &&
    typeof rawStart.lng === 'number' &&
    typeof rawStart.lat === 'number' &&
    Number.isFinite(rawStart.x) &&
    Number.isFinite(rawStart.y) &&
    Number.isFinite(rawStart.lng) &&
    Number.isFinite(rawStart.lat)
      ? {
          x: rawStart.x,
          y: rawStart.y,
          lng: rawStart.lng,
          lat: rawStart.lat,
        }
      : null;

  return {
    completedMarkers: sanitizeTrueMap(candidate.completedMarkers),
    completedSubItems: sanitizeTrueMap(candidate.completedSubItems),
    completedVaults: sanitizeTrueMap(candidate.completedVaults),
    completedMeditationsPartner: sanitizeTrueMap(
      candidate.completedMeditationsPartner
    ),
    completedMissions: sanitizeTrueMap(candidate.completedMissions),
    completedVideoGames: sanitizeTrueMap(candidate.completedVideoGames),
    completedTrophies: sanitizeTrueMap(candidate.completedTrophies),
    manualCounts: sanitizeManualCounts(candidate.manualCounts),
    visibleCategories:
      'visibleCategories' in candidate
        ? sanitizeTrueMap(candidate.visibleCategories)
        : def.visibleCategories,
    customPins: sanitizeCustomPins(candidate.customPins),
    settings: {
      mapStyle: rawSettings.mapStyle === 'night' ? 'night' : 'day',
      hideCompleted: Boolean(rawSettings.hideCompleted),
      showDistricts:
        typeof rawSettings.showDistricts === 'boolean'
          ? rawSettings.showDistricts
          : def.settings.showDistricts,
      autoAdvanceCamera:
        typeof rawSettings.autoAdvanceCamera === 'boolean'
          ? rawSettings.autoAdvanceCamera
          : def.settings.autoAdvanceCamera,
      customStart,
      travelMode: sanitizeTravelMode(rawSettings.travelMode),
    },
  };
}

export function serializeBackup(state: AppState): string {
  const envelope: BackupEnvelope = {
    format: 'gtavi-100-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: state,
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseBackupJson(jsonText: string): {
  state: AppState;
  exportedAt: string | null;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Could not parse JSON. Make sure the backup text is valid JSON.');
  }
  const exportedAt =
    isPlainObject(parsed) && typeof parsed.exportedAt === 'string'
      ? parsed.exportedAt
      : null;
  return {
    state: sanitizeAppState(parsed),
    exportedAt,
  };
}

export function mergeAppStates(current: AppState, incoming: AppState): AppState {
  const manualCounts: Record<string, number> = { ...current.manualCounts };
  for (const [k, v] of Object.entries(incoming.manualCounts)) {
    manualCounts[k] = Math.max(manualCounts[k] || 0, v);
  }

  const pinsById = new Map<string, CustomPin>();
  for (const p of current.customPins) pinsById.set(p.id, p);
  for (const p of incoming.customPins) {
    if (!pinsById.has(p.id)) pinsById.set(p.id, p);
  }

  return {
    completedMarkers: { ...current.completedMarkers, ...incoming.completedMarkers },
    completedSubItems: {
      ...current.completedSubItems,
      ...incoming.completedSubItems,
    },
    completedVaults: { ...current.completedVaults, ...incoming.completedVaults },
    completedMeditationsPartner: {
      ...current.completedMeditationsPartner,
      ...incoming.completedMeditationsPartner,
    },
    completedMissions: { ...current.completedMissions, ...incoming.completedMissions },
    completedVideoGames: {
      ...current.completedVideoGames,
      ...incoming.completedVideoGames,
    },
    completedTrophies: {
      ...current.completedTrophies,
      ...incoming.completedTrophies,
    },
    manualCounts,
    visibleCategories: {
      ...current.visibleCategories,
      ...incoming.visibleCategories,
    },
    customPins: Array.from(pinsById.values()),
    settings: current.settings,
  };
}

export function summarizeStateStorage(state: AppState): {
  markersCount: number;
  missionsCount: number;
  vaultsCount: number;
  pinsCount: number;
  bytes: number;
} {
  const serialized = JSON.stringify(state);
  return {
    markersCount: Object.keys(state.completedMarkers).length,
    missionsCount: Object.keys(state.completedMissions).length,
    vaultsCount: Object.keys(state.completedVaults).length,
    pinsCount: state.customPins.length,
    bytes: new Blob([serialized]).size,
  };
}
