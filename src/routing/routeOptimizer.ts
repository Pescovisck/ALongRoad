import {
  compassBearing,
  gameDistance,
  gameToLngLat,
  SWEEP_ZONES,
} from '../config/mapConfig';
import {
  CHECKLIST_REQUIREMENTS_MAP,
  STUNT_CATEGORIES,
} from '../data/checklistData';
import {
  computeCardSets,
  computeProgress,
  getMarkerCompletedUnitCount,
  isMarkerCompleted,
} from '../state/store';
import type {
  ActiveRoute,
  AppState,
  GameMarker,
  LoadedMapData,
  ResolvedVehicle,
  RouteLegSegment,
  RouteStop,
  TravelMode,
  ZoneId,
} from '../types';
import {
  buildTravelCostMatrix,
  computeLegRoute,
  getPointDrivableComponent,
  resolveTravelVehicle,
} from './terrainRouter';

export interface Point2D {
  x: number;
  y: number;
  label?: string;
}

function rankByDensityAndProximity(
  candidates: GameMarker[],
  startPoint?: Point2D | null
): GameMarker[] {
  let cx = startPoint?.x ?? 0;
  let cy = startPoint?.y ?? 0;
  if (!startPoint) {
    for (const m of candidates) {
      cx += m.x;
      cy += m.y;
    }
    cx /= candidates.length;
    cy /= candidates.length;
  }

  // Score each candidate by average distance to its 4 nearest neighbors + mild bias toward center/start
  const scored = candidates.map((m) => {
    const dists: number[] = [];
    for (const other of candidates) {
      if (other === m) continue;
      dists.push(gameDistance(m.x, m.y, other.x, other.y));
    }
    dists.sort((a, b) => a - b);
    const k = Math.min(4, dists.length);
    let nnSum = 0;
    for (let i = 0; i < k; i++) nnSum += dists[i];
    const avgNN = k > 0 ? nnSum / k : 0;
    const distCenter = gameDistance(m.x, m.y, cx, cy);
    return {
      marker: m,
      score: avgNN * 0.7 + distCenter * 0.3,
    };
  });

  scored.sort((a, b) => a.score - b.score);
  return scored.map((s) => s.marker);
}

/**
 * Selects the tightest `count` markers from `candidates` using local cluster density
 * (or proximity to `startPoint` if provided) so partial-quota routes drop remote outliers.
 */
function pickDensestSubset(
  candidates: GameMarker[],
  count: number,
  startPoint?: Point2D | null
): GameMarker[] {
  if (count <= 0) return [];
  if (candidates.length <= count) return [...candidates];
  return rankByDensityAndProximity(candidates, startPoint).slice(0, count);
}

export function getOptimalMarkersForRequirement(
  reqId: string,
  data: LoadedMapData,
  state: AppState,
  startPoint?: Point2D | null
): GameMarker[] {
  const def = CHECKLIST_REQUIREMENTS_MAP.get(reqId);
  if (!def) return [];

  const progress = computeProgress(state, data);
  const reqProg = progress.requirements.get(reqId);
  const remainingNeeded = reqProg ? Math.max(0, reqProg.target - reqProg.current) : def.target;

  if (remainingNeeded <= 0) return [];

  // 1. Big Bank Vaults
  if (reqId === 'vaults_hit') {
    const bigBanks = data.categoriesByKey.get('big_banks');
    if (!bigBanks) return [];
    return bigBanks.markers.filter((m) => !state.completedVaults[m.id]);
  }

  // 2. Stunts: Bridges -> Knife Flights -> Base Jumps -> nearest Stunt Jumps
  if (reqId === 'stunts') {
    const ordered: GameMarker[] = [];
    for (const catKey of STUNT_CATEGORIES) {
      const cat = data.categoriesByKey.get(catKey);
      if (!cat) continue;
      const incomplete = cat.markers.filter((m) => !state.completedMarkers[m.id]);
      if (catKey === 'native_stunt_jumps') {
        const stillNeeded = Math.max(0, remainingNeeded - ordered.length);
        ordered.push(...pickDensestSubset(incomplete, stillNeeded, startPoint));
      } else {
        ordered.push(...incomplete);
      }
      if (ordered.length >= remainingNeeded) break;
    }
    return ordered.slice(0, remainingNeeded);
  }

  // 3. Collectible Card Sets: 15 fastest sets (skip 3 largest)
  if (reqId === 'collectible_card_sets') {
    const sets = computeCardSets(state, data);
    const chosenSets = sets.filter((s) => !s.recommendedSkip && !s.isComplete);
    const result: GameMarker[] = [];
    for (const s of chosenSets) {
      const cat = data.categoriesByKey.get(s.categoryKey);
      if (!cat) continue;
      for (const m of cat.markers) {
        if (!state.completedMarkers[m.id]) result.push(m);
      }
    }
    return result;
  }

  // 4. Reading Collectibles: Book Swaps + deduplicated Magazines/Books
  if (reqId === 'reading_collectibles') {
    const candidates: GameMarker[] = [];
    const swapCat = data.categoriesByKey.get('native_book_swaps');
    if (swapCat) {
      for (const m of swapCat.markers) {
        if (!state.completedMarkers[m.id]) candidates.push(m);
      }
    }
    const readCat = data.categoriesByKey.get('native_reading_collectibles');
    if (readCat) {
      // Group incomplete copies by uniqueTitle, pick one copy closest to center/start
      const byTitle = new Map<string, GameMarker[]>();
      for (const m of readCat.markers) {
        if (isMarkerCompleted(state, m, data)) continue;
        const title = m.uniqueTitle || m.name;
        const list = byTitle.get(title) || [];
        list.push(m);
        byTitle.set(title, list);
      }
      const refX = startPoint?.x ?? -673;
      const refY = startPoint?.y ?? -391;
      for (const copies of byTitle.values()) {
        copies.sort(
          (a, b) =>
            gameDistance(a.x, a.y, refX, refY) -
            gameDistance(b.x, b.y, refX, refY)
        );
        candidates.push(copies[0]);
      }
    }
    return pickDensestSubset(candidates, remainingNeeded, startPoint);
  }

  // 5. Meditations: each spot counts 2 with partner!
  if (reqId === 'meditation_spots') {
    const medCat = data.categoriesByKey.get('native_meditations');
    if (!medCat) return [];
    const incomplete = medCat.markers.filter((m) => !state.completedMarkers[m.id]);
    const spotsNeeded = Math.ceil(remainingNeeded / 2);
    return pickDensestSubset(incomplete, spotsNeeded, startPoint);
  }

  // 6. Multi-mission spots (Drone Trials & Unique Races)
  if (reqId === 'drone_trials' || reqId === 'unique_races') {
    const allIncomplete: GameMarker[] = [];
    let totalRemainingUnits = 0;
    for (const catKey of def.categoryKeys) {
      const cat = data.categoriesByKey.get(catKey);
      if (!cat) continue;
      for (const m of cat.markers) {
        if (reqId === 'unique_races' && !m.collectible && !m.missionCount) continue;
        if (isMarkerCompleted(state, m, data)) continue;
        const total = m.missionCount && m.missionCount > 0 ? m.missionCount : 1;
        const done = getMarkerCompletedUnitCount(state, m);
        const rem = Math.max(0, total - done);
        if (rem > 0) {
          allIncomplete.push(m);
          totalRemainingUnits += rem;
        }
      }
    }

    if (reqId === 'drone_trials' || totalRemainingUnits <= remainingNeeded) {
      return allIncomplete;
    }

    // For partial quota (30 of 40 races), pick tightest cluster whose races sum to remainingNeeded
    const ranked = rankByDensityAndProximity(allIncomplete, startPoint);
    const selected: GameMarker[] = [];
    let accumulated = 0;
    for (const m of ranked) {
      selected.push(m);
      const total = m.missionCount && m.missionCount > 0 ? m.missionCount : 1;
      accumulated += Math.max(0, total - getMarkerCompletedUnitCount(state, m));
      if (accumulated >= remainingNeeded) break;
    }
    return selected;
  }

  // 7. Standard marker-backed categories
  const allIncomplete: GameMarker[] = [];
  for (const catKey of def.categoryKeys) {
    const cat = data.categoriesByKey.get(catKey);
    if (!cat) continue;
    for (const m of cat.markers) {
      if (!state.completedMarkers[m.id]) {
        allIncomplete.push(m);
      }
    }
  }

  // If total incomplete <= remainingNeeded (e.g. Gang Ops, Payday Loans, Underwater), keep all
  if (allIncomplete.length <= remainingNeeded) {
    return allIncomplete;
  }

  return pickDensestSubset(allIncomplete, remainingNeeded, startPoint);
}

export function optimizeTSP(
  markers: GameMarker[],
  startPoint?: Point2D | null,
  reqLookup?: Map<string, string>,
  vehicle: ResolvedVehicle = 'heli'
): { stops: RouteStop[]; totalDistance: number } {
  const mCount = markers.length;
  if (mCount === 0) {
    return { stops: [], totalDistance: 0 };
  }

  const pts: Array<{ x: number; y: number }> = markers.map((m) => ({
    x: m.x,
    y: m.y,
  }));
  const startPtIdx = startPoint ? pts.length : -1;
  if (startPoint) {
    pts.push({ x: startPoint.x, y: startPoint.y });
  }
  const nPts = pts.length;
  const costMatrix = buildTravelCostMatrix(pts, vehicle);

  const pairCost = (aIdx: number, bIdx: number): number => {
    if (costMatrix) return costMatrix[aIdx * nPts + bIdx];
    return gameDistance(pts[aIdx].x, pts[aIdx].y, pts[bIdx].x, pts[bIdx].y);
  };

  const remainingIndices: number[] = [];
  for (let i = 0; i < mCount; i++) remainingIndices.push(i);
  const orderIndices: number[] = [];

  // Choose initial marker
  let startPos = 0;
  if (startPoint) {
    let bestD = Infinity;
    for (let i = 0; i < remainingIndices.length; i++) {
      const d = pairCost(startPtIdx, remainingIndices[i]);
      if (d < bestD) {
        bestD = d;
        startPos = i;
      }
    }
  } else {
    // Pick westernmost/southernmost edge marker (restricted to main landmass component in Car mode)
    let targetComp = -1;
    if (vehicle === 'car') {
      let bestCompSize = 0;
      for (let i = 0; i < remainingIndices.length; i++) {
        const m = markers[remainingIndices[i]];
        const info = getPointDrivableComponent(m.x, m.y);
        if (info.comp !== -1 && info.size > bestCompSize) {
          bestCompSize = info.size;
          targetComp = info.comp;
        }
      }
    }

    let bestScore = Infinity;
    for (let i = 0; i < remainingIndices.length; i++) {
      const m = markers[remainingIndices[i]];
      if (targetComp !== -1) {
        const info = getPointDrivableComponent(m.x, m.y);
        if (info.comp !== targetComp) continue;
      }
      const score = m.x + m.y * 0.5;
      if (score < bestScore) {
        bestScore = score;
        startPos = i;
      }
    }
  }

  let currentIdx = remainingIndices.splice(startPos, 1)[0];
  orderIndices.push(currentIdx);

  // Nearest-Neighbor construction using terrain-weighted vehicle costs
  while (remainingIndices.length > 0) {
    let bestPos = 0;
    let bestD = Infinity;
    for (let i = 0; i < remainingIndices.length; i++) {
      const d = pairCost(currentIdx, remainingIndices[i]);
      if (d < bestD) {
        bestD = d;
        bestPos = i;
      }
    }
    currentIdx = remainingIndices.splice(bestPos, 1)[0];
    orderIndices.push(currentIdx);
  }

  // Bounded 2-Opt refinement to remove route crossings & water zig-zags
  const n = orderIndices.length;
  if (n >= 4 && n <= 800) {
    const startTime = performance.now();
    let improved = true;
    let iter = 0;
    while (improved && iter < 150 && performance.now() - startTime < 45) {
      improved = false;
      iter += 1;
      for (let i = 0; i < n - 3; i++) {
        const a = orderIndices[i];
        const b = orderIndices[i + 1];
        const dAB = pairCost(a, b);
        for (let k = i + 2; k < n - 1; k++) {
          const c = orderIndices[k];
          const d = orderIndices[k + 1];
          const curDist = dAB + pairCost(c, d);
          const swapDist = pairCost(a, c) + pairCost(b, d);
          if (swapDist + 1e-3 < curDist) {
            // Reverse segment [i+1 .. k]
            let l = i + 1;
            let r = k;
            while (l < r) {
              const tmp = orderIndices[l];
              orderIndices[l] = orderIndices[r];
              orderIndices[r] = tmp;
              l += 1;
              r -= 1;
            }
            improved = true;
            break;
          }
        }
        if (improved) break;
      }
    }
  }

  const startLngLat = startPoint
    ? gameToLngLat(startPoint.x, startPoint.y)
    : null;

  // Build RouteStop array with actual routed leg paths & water crossing flags
  const stops: RouteStop[] = [];
  let cumulativeDistance = 0;
  for (let i = 0; i < orderIndices.length; i++) {
    const m = markers[orderIndices[i]];
    const prev = i > 0 ? markers[orderIndices[i - 1]] : null;

    let legDistance = 0;
    let legPath: [number, number][] | undefined;
    let legSegments: RouteLegSegment[] | undefined;
    let legRequiresWaterCrossing = false;
    let legHasOffroad = false;
    let legDetourRatio = 1;

    if (prev) {
      const leg = computeLegRoute(prev, m, vehicle);
      legDistance = leg.distance;
      legPath = leg.path;
      legSegments = leg.segments.length > 0 ? leg.segments : undefined;
      legRequiresWaterCrossing = leg.requiresWaterCrossing;
      legHasOffroad = leg.hasOffroad;
      legDetourRatio = leg.detourRatio;
    } else if (startPoint && startLngLat) {
      const leg = computeLegRoute(
        {
          x: startPoint.x,
          y: startPoint.y,
          lng: startLngLat[0],
          lat: startLngLat[1],
        },
        m,
        vehicle
      );
      legDistance = leg.distance;
      legPath = leg.path;
      legSegments = leg.segments.length > 0 ? leg.segments : undefined;
      legRequiresWaterCrossing = leg.requiresWaterCrossing;
      legHasOffroad = leg.hasOffroad;
      legDetourRatio = leg.detourRatio;
    }

    const prevX = prev ? prev.x : (startPoint?.x ?? m.x);
    const prevY = prev ? prev.y : (startPoint?.y ?? m.y);
    cumulativeDistance += legDistance;

    stops.push({
      markerId: m.id,
      marker: m,
      index: i,
      legDistance,
      legPath,
      legSegments,
      legRequiresWaterCrossing,
      legHasOffroad,
      legDetourRatio,
      cumulativeDistance,
      bearingFromPrev:
        i === 0 && !startPoint ? 'Start' : compassBearing(prevX, prevY, m.x, m.y),
      linkedReqId: reqLookup?.get(m.id) ?? null,
    });
  }

  return { stops, totalDistance: cumulativeDistance };
}

export function buildRequirementRoute(
  reqIds: string[],
  title: string,
  subtitle: string,
  data: LoadedMapData,
  state: AppState,
  startPoint?: Point2D | null,
  travelMode: TravelMode = 'auto'
): ActiveRoute | null {
  const seen = new Set<string>();
  const markers: GameMarker[] = [];
  const reqLookup = new Map<string, string>();

  for (const reqId of reqIds) {
    const picked = getOptimalMarkersForRequirement(reqId, data, state, startPoint);
    for (const m of picked) {
      if (!seen.has(m.id)) {
        seen.add(m.id);
        markers.push(m);
        reqLookup.set(m.id, reqId);
      }
    }
  }

  if (markers.length === 0) return null;

  const resolvedVehicle = resolveTravelVehicle(travelMode, reqIds, []);
  const { stops, totalDistance } = optimizeTSP(
    markers,
    startPoint,
    reqLookup,
    resolvedVehicle
  );
  return {
    id: `req_${reqIds.join('_')}`,
    title,
    subtitle,
    stops,
    currentIndex: 0,
    totalDistance,
    startPoint: startPoint
      ? { x: startPoint.x, y: startPoint.y, label: startPoint.label || 'Custom Start' }
      : null,
    requirementIds: reqIds,
    travelMode,
    resolvedVehicle,
    sourceMeta: { kind: 'requirement', requirementIds: reqIds },
  };
}

export function buildCategoryRoute(
  categoryKeys: string[],
  title: string,
  subtitle: string,
  data: LoadedMapData,
  state: AppState,
  startPoint?: Point2D | null,
  reqIds: string[] = [],
  travelMode: TravelMode = 'auto'
): ActiveRoute | null {
  const seen = new Set<string>();
  const markers: GameMarker[] = [];

  for (const catKey of categoryKeys) {
    const cat = data.categoriesByKey.get(catKey);
    if (!cat) continue;
    for (const m of cat.markers) {
      if (!isMarkerCompleted(state, m, data) && !seen.has(m.id)) {
        seen.add(m.id);
        markers.push(m);
      }
    }
  }

  if (markers.length === 0) return null;
  const resolvedVehicle = resolveTravelVehicle(travelMode, reqIds, categoryKeys);
  const { stops, totalDistance } = optimizeTSP(
    markers,
    startPoint,
    undefined,
    resolvedVehicle
  );
  return {
    id: `cats_${categoryKeys.slice(0, 3).join('_')}`,
    title,
    subtitle,
    stops,
    currentIndex: 0,
    totalDistance,
    startPoint: startPoint
      ? { x: startPoint.x, y: startPoint.y, label: startPoint.label || 'Custom Start' }
      : null,
    requirementIds: reqIds,
    travelMode,
    resolvedVehicle,
    sourceMeta: { kind: 'categories', categoryKeys, requirementIds: reqIds },
  };
}

export function buildRegionalCombinedRoute(
  zoneId: ZoneId,
  data: LoadedMapData,
  state: AppState,
  startPoint?: Point2D | null,
  travelMode: TravelMode = 'auto'
): ActiveRoute | null {
  const groundReqIds = [
    'collectible_card_sets',
    'cocaine_flamingos',
    'basketball_hoops',
    'waink_locations',
    'reading_collectibles',
    'discovered_styles',
  ];

  const seen = new Set<string>();
  const markers: GameMarker[] = [];
  const reqLookup = new Map<string, string>();

  for (const reqId of groundReqIds) {
    const optimal = getOptimalMarkersForRequirement(reqId, data, state, startPoint);
    for (const m of optimal) {
      if (m.zoneId === zoneId && !seen.has(m.id)) {
        seen.add(m.id);
        markers.push(m);
        reqLookup.set(m.id, reqId);
      }
    }
  }

  if (markers.length === 0) return null;

  const zoneMeta = SWEEP_ZONES.find((z) => z.id === zoneId);
  const resolvedVehicle = resolveTravelVehicle(travelMode, groundReqIds, []);
  const { stops, totalDistance } = optimizeTSP(
    markers,
    startPoint,
    reqLookup,
    resolvedVehicle
  );

  return {
    id: `sweep_${zoneId}`,
    title: `Sweep: ${zoneMeta?.name ?? zoneId}`,
    subtitle: `${stops.length} optimal ground collectibles in this region`,
    stops,
    currentIndex: 0,
    totalDistance,
    startPoint: startPoint
      ? { x: startPoint.x, y: startPoint.y, label: startPoint.label || 'Custom Start' }
      : null,
    requirementIds: groundReqIds,
    travelMode,
    resolvedVehicle,
    sourceMeta: { kind: 'regional_sweep', zoneId },
  };
}

/**
 * Builds a strict sequential route preserving the exact order of markers
 * in `categoryKeys` (used for multi-step Easter egg mysteries that must
 * happen in order).
 */
export function buildOrderedRoute(
  categoryKeys: string[],
  title: string,
  subtitle: string,
  data: LoadedMapData,
  state: AppState,
  orderedMarkerKeys?: string[],
  startMarkerId?: string
): ActiveRoute | null {
  const seen = new Set<string>();
  const orderedMarkers: GameMarker[] = [];

  for (const catKey of categoryKeys) {
    const cat = data.categoriesByKey.get(catKey);
    if (!cat) continue;
    for (const m of cat.markers) {
      if (!seen.has(m.id)) {
        seen.add(m.id);
        orderedMarkers.push(m);
      }
    }
  }

  if (orderedMarkers.length === 0) return null;

  if (orderedMarkerKeys && orderedMarkerKeys.length > 0) {
    const keyOrder = new Map(orderedMarkerKeys.map((k, idx) => [k, idx]));
    orderedMarkers.sort(
      (a, b) =>
        (keyOrder.get(a.key) ?? Number.MAX_SAFE_INTEGER) -
        (keyOrder.get(b.key) ?? Number.MAX_SAFE_INTEGER)
    );
  }

  const stops: RouteStop[] = [];
  let cumulativeDistance = 0;
  let firstIncompleteIndex = -1;
  let explicitStartIndex = -1;

  for (let i = 0; i < orderedMarkers.length; i++) {
    const m = orderedMarkers[i];
    if (startMarkerId && m.id === startMarkerId) {
      explicitStartIndex = i;
    }
    if (firstIncompleteIndex === -1 && !isMarkerCompleted(state, m, data)) {
      firstIncompleteIndex = i;
    }
    const prev = i > 0 ? orderedMarkers[i - 1] : null;
    const legDistance = prev ? gameDistance(prev.x, prev.y, m.x, m.y) : 0;
    cumulativeDistance += legDistance;
    stops.push({
      markerId: m.id,
      marker: m,
      index: i,
      legDistance,
      cumulativeDistance,
      bearingFromPrev: prev ? compassBearing(prev.x, prev.y, m.x, m.y) : 'Start',
      linkedReqId: null,
    });
  }

  const initialIndex =
    explicitStartIndex !== -1
      ? explicitStartIndex
      : firstIncompleteIndex === -1
        ? 0
        : firstIncompleteIndex;

  return {
    id: `ordered_${categoryKeys.join('_')}`,
    title,
    subtitle,
    stops,
    currentIndex: initialIndex,
    totalDistance: cumulativeDistance,
    startPoint: null,
    requirementIds: [],
    ordered: true,
    travelMode: 'auto',
    resolvedVehicle: 'heli',
  };
}
