import {
  PROJECTION,
  gameDistance,
  gameToLngLat,
} from '../config/mapConfig';
import {
  TERRAIN_BRIDGE,
  TERRAIN_DEEP_WATER,
  TERRAIN_GRID_SIZE,
  TERRAIN_LAND,
  TERRAIN_ROAD,
  TERRAIN_SHALLOW_WATER,
  decodeTerrainGrid,
} from '../data/leonidaTerrainGrid';
import type {
  LegSegmentMode,
  ResolvedVehicle,
  RouteLegSegment,
  TravelMode,
} from '../types';

export interface RoutePoint2D {
  x: number;
  y: number;
  lng: number;
  lat: number;
}

export interface ComputedLegRoute {
  distance: number;
  path?: [number, number][];
  segments: RouteLegSegment[];
  requiresWaterCrossing: boolean;
  hasOffroad: boolean;
  detourRatio: number;
}

const OCEAN_AUTO_KEYS = new Set([
  'underwater_discoveries',
  'kenton_sets',
  'native_underwater_discoveries',
  'native_kentons_treasures',
  'native_kenton_relics',
]);

const AERIAL_AUTO_KEYS = new Set([
  'stunts',
  'native_under_bridges',
  'native_knife_flights',
  'native_base_jumps',
  'native_stunt_jumps',
  'meditation_spots',
  'native_meditations',
  'drone_trials',
  'top_fun_drones',
  'unique_playlists',
  'native_unique_playlists',
]);

export function resolveTravelVehicle(
  mode: TravelMode,
  requirementIds: string[] = [],
  categoryKeys: string[] = []
): ResolvedVehicle {
  if (mode !== 'auto') return mode;
  const keys = [...requirementIds, ...categoryKeys];
  if (keys.length === 0) return 'car';
  if (keys.every((k) => OCEAN_AUTO_KEYS.has(k))) return 'boat';
  if (keys.every((k) => AERIAL_AUTO_KEYS.has(k))) return 'heli';
  return 'car';
}

const FINE_SIZE = TERRAIN_GRID_SIZE; // 1024 (24m/cell)
const BOAT_LEG_SIZE = FINE_SIZE >> 1; // 512 (48m/cell for fast Boat & island-hop A*)
const COARSE_CAR_SIZE = FINE_SIZE >> 2; // 256 (96m/cell for dense Car TSP matrix)
const COARSE_BOAT_SIZE = FINE_SIZE >> 3; // 128 (192m/cell for wide Boat TSP matrix)
const MAX_CELLS = FINE_SIZE * FINE_SIZE; // 1,048,576
const MAINLAND_COMP_MIN_CELLS = 2500;
const SQRT2 = Math.SQRT2;
const OCTILE_C = SQRT2 - 1;

// Car traversal costs: strongly favor roads & bridges over off-road; severely penalize all water
const CAR_ROAD_COST = 1.0;
const CAR_BRIDGE_COST = 1.0;
const CAR_LAND_COST = 4.2;
const CAR_SHALLOW_WATER_COST = 65.0;
const CAR_DEEP_WATER_COST = 140.0;

// Boat traversal costs: navigate deep & shallow water + under bridges, avoid land/roads
const BOAT_DEEP_WATER_COST = 1.0;
const BOAT_SHALLOW_WATER_COST = 1.15;
const BOAT_BRIDGE_COST = 1.25;
const BOAT_LAND_COST = 45.0;
const BOAT_ROAD_COST = 60.0;

const DX = [-1, 0, 1, -1, 1, -1, 0, 1];
const DY = [-1, -1, -1, 0, 0, 1, 1, 1];

export function isDrivableCell(val: number): boolean {
  return val >= TERRAIN_LAND;
}

export function isWaterNavigableCell(val: number): boolean {
  return (
    val === TERRAIN_DEEP_WATER ||
    val === TERRAIN_SHALLOW_WATER ||
    val === TERRAIN_BRIDGE
  );
}

let coarseCarGridCache: Uint8Array | null = null;
let boatLegGrid512Cache: Uint8Array | null = null;
let coarseBoatGrid128Cache: Uint8Array | null = null;
let drivableComponentsCache: Int32Array | null = null;
let drivableComponentSizesCache: Int32Array | null = null;

/**
 * Builds a road- and bridge-preserving 256x256 coarse grid (4x4 pooling from 1024x1024)
 * exclusively for speeding up dense Car TSP cost matrices while component isolation stays on 1024x1024.
 */
function getCoarseCarGrid(): Uint8Array {
  if (coarseCarGridCache) return coarseCarGridCache;
  const fine = decodeTerrainGrid();
  const coarse = new Uint8Array(COARSE_CAR_SIZE * COARSE_CAR_SIZE);
  for (let cy = 0; cy < COARSE_CAR_SIZE; cy++) {
    const fyBase = cy * 4;
    for (let cx = 0; cx < COARSE_CAR_SIZE; cx++) {
      const fxBase = cx * 4;
      let hasBridge = false;
      let hasRoad = false;
      let hasShallow = false;
      let landCount = 0;

      for (let dy = 0; dy < 4; dy++) {
        const rowOff = (fyBase + dy) * FINE_SIZE + fxBase;
        for (let dx = 0; dx < 4; dx++) {
          const val = fine[rowOff + dx];
          if (val === TERRAIN_BRIDGE) hasBridge = true;
          else if (val === TERRAIN_ROAD) hasRoad = true;
          else if (val === TERRAIN_LAND) landCount++;
          else if (val === TERRAIN_SHALLOW_WATER) hasShallow = true;
        }
      }

      if (hasBridge) {
        coarse[cy * COARSE_CAR_SIZE + cx] = TERRAIN_BRIDGE;
      } else if (hasRoad) {
        coarse[cy * COARSE_CAR_SIZE + cx] = TERRAIN_ROAD;
      } else if (landCount >= 7) {
        coarse[cy * COARSE_CAR_SIZE + cx] = TERRAIN_LAND;
      } else if (hasShallow) {
        coarse[cy * COARSE_CAR_SIZE + cx] = TERRAIN_SHALLOW_WATER;
      } else {
        coarse[cy * COARSE_CAR_SIZE + cx] = TERRAIN_DEEP_WATER;
      }
    }
  }
  coarseCarGridCache = coarse;
  return coarse;
}

/**
 * Builds a water- and bridge-preserving 512x512 grid (2x2 pooling from 1024x1024)
 * for fast open-water Boat & small-island-hop A* legs.
 */
function getBoatLegGrid512(): Uint8Array {
  if (boatLegGrid512Cache) return boatLegGrid512Cache;
  const fine = decodeTerrainGrid();
  const grid512 = new Uint8Array(BOAT_LEG_SIZE * BOAT_LEG_SIZE);
  for (let cy = 0; cy < BOAT_LEG_SIZE; cy++) {
    const fy = cy * 2;
    for (let cx = 0; cx < BOAT_LEG_SIZE; cx++) {
      const fx = cx * 2;
      const a = fine[fy * FINE_SIZE + fx];
      const b = fine[fy * FINE_SIZE + fx + 1];
      const c = fine[(fy + 1) * FINE_SIZE + fx];
      const d = fine[(fy + 1) * FINE_SIZE + fx + 1];

      if (
        a === TERRAIN_BRIDGE ||
        b === TERRAIN_BRIDGE ||
        c === TERRAIN_BRIDGE ||
        d === TERRAIN_BRIDGE
      ) {
        grid512[cy * BOAT_LEG_SIZE + cx] = TERRAIN_BRIDGE;
      } else if (
        a === TERRAIN_DEEP_WATER ||
        b === TERRAIN_DEEP_WATER ||
        c === TERRAIN_DEEP_WATER ||
        d === TERRAIN_DEEP_WATER
      ) {
        grid512[cy * BOAT_LEG_SIZE + cx] = TERRAIN_DEEP_WATER;
      } else if (
        a === TERRAIN_SHALLOW_WATER ||
        b === TERRAIN_SHALLOW_WATER ||
        c === TERRAIN_SHALLOW_WATER ||
        d === TERRAIN_SHALLOW_WATER
      ) {
        grid512[cy * BOAT_LEG_SIZE + cx] = TERRAIN_SHALLOW_WATER;
      } else if (
        a === TERRAIN_LAND ||
        b === TERRAIN_LAND ||
        c === TERRAIN_LAND ||
        d === TERRAIN_LAND
      ) {
        grid512[cy * BOAT_LEG_SIZE + cx] = TERRAIN_LAND;
      } else {
        grid512[cy * BOAT_LEG_SIZE + cx] = TERRAIN_ROAD;
      }
    }
  }
  boatLegGrid512Cache = grid512;
  return grid512;
}

/**
 * Builds a bridge- and channel-preserving 128x128 grid (8x8 pooling from 1024x1024)
 * exclusively for speeding up wide Boat TSP cost matrices.
 */
function getCoarseBoatGrid128(): Uint8Array {
  if (coarseBoatGrid128Cache) return coarseBoatGrid128Cache;
  const fine = decodeTerrainGrid();
  const coarse = new Uint8Array(COARSE_BOAT_SIZE * COARSE_BOAT_SIZE);
  for (let cy = 0; cy < COARSE_BOAT_SIZE; cy++) {
    const fyBase = cy * 8;
    for (let cx = 0; cx < COARSE_BOAT_SIZE; cx++) {
      const fxBase = cx * 8;
      let hasBridge = false;
      let hasDeep = false;
      let hasShallow = false;
      let hasLand = false;
      for (let dy = 0; dy < 8; dy++) {
        const rowOff = (fyBase + dy) * FINE_SIZE + fxBase;
        for (let dx = 0; dx < 8; dx++) {
          const val = fine[rowOff + dx];
          if (val === TERRAIN_BRIDGE) hasBridge = true;
          else if (val === TERRAIN_DEEP_WATER) hasDeep = true;
          else if (val === TERRAIN_SHALLOW_WATER) hasShallow = true;
          else if (val === TERRAIN_LAND) hasLand = true;
        }
      }

      if (hasBridge) {
        coarse[cy * COARSE_BOAT_SIZE + cx] = TERRAIN_BRIDGE;
      } else if (hasDeep) {
        coarse[cy * COARSE_BOAT_SIZE + cx] = TERRAIN_DEEP_WATER;
      } else if (hasShallow) {
        coarse[cy * COARSE_BOAT_SIZE + cx] = TERRAIN_SHALLOW_WATER;
      } else if (hasLand) {
        coarse[cy * COARSE_BOAT_SIZE + cx] = TERRAIN_LAND;
      } else {
        coarse[cy * COARSE_BOAT_SIZE + cx] = TERRAIN_ROAD;
      }
    }
  }
  coarseBoatGrid128Cache = coarse;
  return coarse;
}

/**
 * Checks whether a diagonal step jumps across pure water between two non-road land corners.
 */
function isDiagonalWaterJump(
  grid: Uint8Array,
  gridSize: number,
  cx: number,
  cy: number,
  nx: number,
  ny: number,
  cFrom: number,
  cTo: number
): boolean {
  const orthA = grid[cy * gridSize + nx];
  const orthB = grid[ny * gridSize + cx];
  return (
    !isDrivableCell(orthA) &&
    !isDrivableCell(orthB) &&
    !(cFrom >= TERRAIN_ROAD && cTo >= TERRAIN_ROAD)
  );
}

/**
 * Precomputes connected drivable landmasses & bridged island clusters on the 1024x1024 grid.
 */
export function getDrivableComponents(): Int32Array {
  if (drivableComponentsCache) return drivableComponentsCache;
  const grid = decodeTerrainGrid();
  const comps = new Int32Array(MAX_CELLS);
  comps.fill(-1);

  const queue = new Int32Array(MAX_CELLS);
  const sizes: number[] = [];
  let cid = 0;

  for (let start = 0; start < MAX_CELLS; start++) {
    if (!isDrivableCell(grid[start]) || comps[start] !== -1) continue;
    comps[start] = cid;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;

    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % FINE_SIZE;
      const cy = (cur / FINE_SIZE) | 0;
      const cFrom = grid[cur];

      for (let d = 0; d < 8; d++) {
        const nx = cx + DX[d];
        const ny = cy + DY[d];
        if (nx < 0 || nx >= FINE_SIZE || ny < 0 || ny >= FINE_SIZE) continue;
        const nxt = ny * FINE_SIZE + nx;
        if (comps[nxt] !== -1) continue;
        const cTo = grid[nxt];
        if (!isDrivableCell(cTo)) continue;

        if (
          DX[d] !== 0 &&
          DY[d] !== 0 &&
          isDiagonalWaterJump(grid, FINE_SIZE, cx, cy, nx, ny, cFrom, cTo)
        ) {
          continue;
        }

        comps[nxt] = cid;
        queue[tail++] = nxt;
      }
    }

    sizes.push(tail);
    cid++;
  }

  drivableComponentsCache = comps;
  drivableComponentSizesCache = new Int32Array(sizes);
  return comps;
}

export function getDrivableComponentSizes(): Int32Array {
  if (!drivableComponentSizesCache) {
    getDrivableComponents();
  }
  return drivableComponentSizesCache!;
}

export function getPointDrivableComponent(
  x: number,
  y: number
): { comp: number; size: number } {
  const grid = decodeTerrainGrid();
  const comps = getDrivableComponents();
  const sizes = getDrivableComponentSizes();
  const raw = gameToGrid(x, y, FINE_SIZE);
  const snap = snapToDrivableCell(grid, raw.gx, raw.gy, FINE_SIZE);
  if (!snap) return { comp: -1, size: 0 };
  const comp = comps[snap.idx];
  return { comp, size: comp !== -1 ? sizes[comp] : 0 };
}

export function gameToGrid(
  x: number,
  y: number,
  gridSize = FINE_SIZE
): { gx: number; gy: number } {
  const gx = Math.max(
    0,
    Math.min(
      gridSize - 1,
      Math.floor(((x - PROJECTION.left) / PROJECTION.size) * gridSize)
    )
  );
  const gy = Math.max(
    0,
    Math.min(
      gridSize - 1,
      Math.floor(((PROJECTION.top - y) / PROJECTION.size) * gridSize)
    )
  );
  return { gx, gy };
}

export function gridCenterToGame(
  gx: number,
  gy: number,
  gridSize = FINE_SIZE
): { x: number; y: number } {
  return {
    x: PROJECTION.left + ((gx + 0.5) / gridSize) * PROJECTION.size,
    y: PROJECTION.top - ((gy + 0.5) / gridSize) * PROJECTION.size,
  };
}

/**
 * Snaps a coordinate onto a drivable cell within `maxR` cells (r <= 2 = 48m on 1024x1024,
 * r <= 1 on coarse grids), preferring smaller radius first, then roads/bridges, then orthogonal steps.
 * Returns null for genuinely offshore water markers.
 */
function snapToDrivableCell(
  grid: Uint8Array,
  gx: number,
  gy: number,
  gridSize = FINE_SIZE
): { gx: number; gy: number; idx: number } | null {
  const directIdx = gy * gridSize + gx;
  if (isDrivableCell(grid[directIdx])) {
    return { gx, gy, idx: directIdx };
  }

  const maxR = gridSize === FINE_SIZE ? 2 : 1;
  for (let r = 1; r <= maxR; r++) {
    let bestGx = -1;
    let bestGy = -1;
    let bestIdx = -1;
    let bestScore = -1;

    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx < 0 || nx >= gridSize || ny < 0 || ny >= gridSize) continue;
        const idx = ny * gridSize + nx;
        const val = grid[idx];
        if (!isDrivableCell(val)) continue;
        const terrainPriority = val >= TERRAIN_ROAD ? 20 : 10;
        const orthPriority = dx === 0 || dy === 0 ? 2 : 1;
        const score = terrainPriority + orthPriority;
        if (score > bestScore) {
          bestScore = score;
          bestGx = nx;
          bestGy = ny;
          bestIdx = idx;
        }
      }
    }

    if (bestIdx !== -1) {
      return { gx: bestGx, gy: bestGy, idx: bestIdx };
    }
  }

  return null;
}

function terrainCellCost(cellVal: number, vehicle: ResolvedVehicle): number {
  if (vehicle === 'car') {
    if (cellVal === TERRAIN_ROAD) return CAR_ROAD_COST;
    if (cellVal === TERRAIN_BRIDGE) return CAR_BRIDGE_COST;
    if (cellVal === TERRAIN_LAND) return CAR_LAND_COST;
    if (cellVal === TERRAIN_SHALLOW_WATER) return CAR_SHALLOW_WATER_COST;
    return CAR_DEEP_WATER_COST;
  }
  if (vehicle === 'boat') {
    if (cellVal === TERRAIN_DEEP_WATER) return BOAT_DEEP_WATER_COST;
    if (cellVal === TERRAIN_SHALLOW_WATER) return BOAT_SHALLOW_WATER_COST;
    if (cellVal === TERRAIN_BRIDGE) return BOAT_BRIDGE_COST;
    if (cellVal === TERRAIN_ROAD) return BOAT_ROAD_COST;
    return BOAT_LAND_COST;
  }
  return 1.0;
}

function moveStepCost(
  grid: Uint8Array,
  gridSize: number,
  cx: number,
  cy: number,
  nx: number,
  ny: number,
  isDiag: boolean,
  vehicle: ResolvedVehicle
): number {
  const cFrom = grid[cy * gridSize + cx];
  const cTo = grid[ny * gridSize + nx];
  let baseCost =
    (terrainCellCost(cFrom, vehicle) + terrainCellCost(cTo, vehicle)) * 0.5;

  if (
    isDiag &&
    vehicle === 'car' &&
    isDiagonalWaterJump(grid, gridSize, cx, cy, nx, ny, cFrom, cTo)
  ) {
    const orthA = grid[cy * gridSize + nx];
    const orthB = grid[ny * gridSize + cx];
    const diagWaterCost =
      orthA === TERRAIN_DEEP_WATER || orthB === TERRAIN_DEEP_WATER
        ? CAR_DEEP_WATER_COST
        : CAR_SHALLOW_WATER_COST;
    baseCost = Math.max(baseCost, diagWaterCost);
  }

  return baseCost * (isDiag ? SQRT2 : 1);
}

// Reusable typed scratch buffers for zero-GC Dijkstra / A* searches
const distBuf = new Float32Array(MAX_CELLS);
const seenStamp = new Uint32Array(MAX_CELLS);
const closedStamp = new Uint32Array(MAX_CELLS);
const parentBuf = new Int32Array(MAX_CELLS);
let globalStamp = 1;

let heapCost = new Float32Array(MAX_CELLS);
let heapNode = new Int32Array(MAX_CELLS);
let heapLen = 0;

function ensureHeapCapacity(): void {
  if (heapLen < heapNode.length) return;
  const nextCap = heapNode.length * 2;
  const nextCost = new Float32Array(nextCap);
  const nextNode = new Int32Array(nextCap);
  nextCost.set(heapCost);
  nextNode.set(heapNode);
  heapCost = nextCost;
  heapNode = nextNode;
}

function heapPush(node: number, cost: number): void {
  ensureHeapCapacity();
  let i = heapLen++;
  heapNode[i] = node;
  heapCost[i] = cost;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heapCost[p] <= cost) break;
    heapNode[i] = heapNode[p];
    heapCost[i] = heapCost[p];
    i = p;
  }
  heapNode[i] = node;
  heapCost[i] = cost;
}

function heapPopNode(): number {
  const top = heapNode[0];
  heapLen--;
  if (heapLen > 0) {
    const lastNode = heapNode[heapLen];
    const lastCost = heapCost[heapLen];
    let i = 0;
    const half = heapLen >> 1;
    while (i < half) {
      let child = (i << 1) + 1;
      const right = child + 1;
      if (right < heapLen && heapCost[right] < heapCost[child]) {
        child = right;
      }
      if (lastCost <= heapCost[child]) break;
      heapNode[i] = heapNode[child];
      heapCost[i] = heapCost[child];
      i = child;
    }
    heapNode[i] = lastNode;
    heapCost[i] = lastCost;
  }
  return top;
}

function nextSearchStamp(): number {
  globalStamp += 1;
  if (globalStamp >= 0xfffffff0) {
    seenStamp.fill(0);
    closedStamp.fill(0);
    globalStamp = 1;
  }
  return globalStamp;
}

/**
 * Runs a strictly drivable (water-forbidden) Dijkstra from `srcCell` toward `targetCellsSet`,
 * storing weighted shortest-path distances (in effective meters) into row `srcU` of `uDistMatrix`.
 */
function runCarLandDijkstra(
  grid: Uint8Array,
  gridSize: number,
  cellMeters: number,
  srcCell: number,
  srcU: number,
  targetCellsSet: Set<number>,
  cellToUIdx: Map<number, number>,
  uCount: number,
  uDistMatrix: Float32Array,
  bMinX: number,
  bMaxX: number,
  bMinY: number,
  bMaxY: number
): number {
  const stamp = nextSearchStamp();
  heapLen = 0;
  let remainingTargets = targetCellsSet.size;

  seenStamp[srcCell] = stamp;
  distBuf[srcCell] = 0;
  heapPush(srcCell, 0);

  while (heapLen > 0) {
    const topCost = heapCost[0];
    const u = heapPopNode();
    if (closedStamp[u] === stamp) continue;
    closedStamp[u] = stamp;

    if (targetCellsSet.has(u)) {
      const uIdx = cellToUIdx.get(u);
      if (uIdx !== undefined) {
        uDistMatrix[srcU * uCount + uIdx] = topCost * cellMeters;
        remainingTargets -= 1;
        if (remainingTargets <= 0) break;
      }
    }

    const ux = u % gridSize;
    const uy = (u / gridSize) | 0;
    const cFrom = grid[u];

    for (let d = 0; d < 8; d++) {
      const nx = ux + DX[d];
      const ny = uy + DY[d];
      if (nx < bMinX || nx > bMaxX || ny < bMinY || ny > bMaxY) continue;
      const v = ny * gridSize + nx;
      if (closedStamp[v] === stamp) continue;

      const cTo = grid[v];
      if (!isDrivableCell(cTo)) continue;

      const isDiag = DX[d] !== 0 && DY[d] !== 0;
      if (
        isDiag &&
        isDiagonalWaterJump(grid, gridSize, ux, uy, nx, ny, cFrom, cTo)
      ) {
        continue;
      }

      const step =
        (terrainCellCost(cFrom, 'car') + terrainCellCost(cTo, 'car')) *
        0.5 *
        (isDiag ? SQRT2 : 1);
      const nextCost = topCost + step;
      if (seenStamp[v] !== stamp || nextCost < distBuf[v]) {
        seenStamp[v] = stamp;
        distBuf[v] = nextCost;
        heapPush(v, nextCost);
      }
    }
  }

  return remainingTargets;
}

function buildCarCostMatrix(points: ReadonlyArray<{ x: number; y: number }>): Float32Array {
  const n = points.length;
  const fineGrid = decodeTerrainGrid();
  const comps = getDrivableComponents();
  const compSizes = getDrivableComponentSizes();

  const compOf = new Int32Array(n);
  const fineSnapOf: Array<{ gx: number; gy: number; idx: number } | null> = new Array(n);
  compOf.fill(-1);

  const uniqueFineSet = new Set<number>();
  for (let i = 0; i < n; i++) {
    const raw = gameToGrid(points[i].x, points[i].y, FINE_SIZE);
    const snap = snapToDrivableCell(fineGrid, raw.gx, raw.gy, FINE_SIZE);
    fineSnapOf[i] = snap;
    if (!snap) continue;
    compOf[i] = comps[snap.idx];
    uniqueFineSet.add(snap.idx);
  }

  const useCoarse = uniqueFineSet.size > 30;
  const gridSize = useCoarse ? COARSE_CAR_SIZE : FINE_SIZE;
  const searchGrid = useCoarse ? getCoarseCarGrid() : fineGrid;
  const cellMeters = PROJECTION.size / gridSize;
  const margin = useCoarse ? 32 : 128;

  const searchCellOf = new Int32Array(n);
  searchCellOf.fill(-1);

  const uniqueCellsList: number[] = [];
  const cellToUIdx = new Map<number, number>();
  const cellsByComp = new Map<number, number[]>();

  let minX = gridSize - 1;
  let maxX = 0;
  let minY = gridSize - 1;
  let maxY = 0;

  for (let i = 0; i < n; i++) {
    const snap = fineSnapOf[i];
    if (!snap) continue;
    const cid = compOf[i];

    let gx = useCoarse ? snap.gx >> 2 : snap.gx;
    let gy = useCoarse ? snap.gy >> 2 : snap.gy;
    let sIdx = gy * gridSize + gx;
    if (useCoarse && !isDrivableCell(searchGrid[sIdx])) {
      const cSnap = snapToDrivableCell(searchGrid, gx, gy, gridSize);
      if (cSnap) {
        gx = cSnap.gx;
        gy = cSnap.gy;
        sIdx = cSnap.idx;
      }
    }

    searchCellOf[i] = sIdx;
    if (gx < minX) minX = gx;
    if (gx > maxX) maxX = gx;
    if (gy < minY) minY = gy;
    if (gy > maxY) maxY = gy;

    if (!cellToUIdx.has(sIdx)) {
      const uIdx = uniqueCellsList.length;
      cellToUIdx.set(sIdx, uIdx);
      uniqueCellsList.push(sIdx);
    }

    const list = cellsByComp.get(cid);
    if (list) {
      if (!list.includes(sIdx)) list.push(sIdx);
    } else {
      cellsByComp.set(cid, [sIdx]);
    }
  }

  const uCount = uniqueCellsList.length;
  const uDistMatrix = new Float32Array(uCount * uCount);
  uDistMatrix.fill(Infinity);

  const bMinX = Math.max(0, minX - margin);
  const bMaxX = Math.min(gridSize - 1, maxX + margin);
  const bMinY = Math.max(0, minY - margin);
  const bMaxY = Math.min(gridSize - 1, maxY + margin);

  for (const [, compCells] of cellsByComp.entries()) {
    if (compCells.length <= 1) {
      const uIdx = cellToUIdx.get(compCells[0])!;
      uDistMatrix[uIdx * uCount + uIdx] = 0;
      continue;
    }

    const targetSet = new Set(compCells);
    for (const srcCell of compCells) {
      const srcU = cellToUIdx.get(srcCell)!;
      const missing = runCarLandDijkstra(
        searchGrid,
        gridSize,
        cellMeters,
        srcCell,
        srcU,
        targetSet,
        cellToUIdx,
        uCount,
        uDistMatrix,
        bMinX,
        bMaxX,
        bMinY,
        bMaxY
      );
      if (missing > 0) {
        runCarLandDijkstra(
          searchGrid,
          gridSize,
          cellMeters,
          srcCell,
          srcU,
          targetSet,
          cellToUIdx,
          uCount,
          uDistMatrix,
          0,
          gridSize - 1,
          0,
          gridSize - 1
        );
      }
    }
  }

  const matrix = new Float32Array(n * n);
  for (let i = 0; i < n; i++) {
    const ci = compOf[i];
    const sizeI = ci !== -1 ? compSizes[ci] : 0;
    const cellI = searchCellOf[i];
    const ui = cellI !== -1 ? cellToUIdx.get(cellI)! : -1;

    for (let j = i + 1; j < n; j++) {
      const cj = compOf[j];
      const sizeJ = cj !== -1 ? compSizes[cj] : 0;
      const cellJ = searchCellOf[j];
      const straightDist = gameDistance(
        points[i].x,
        points[i].y,
        points[j].x,
        points[j].y
      );

      let cost: number;
      if (ci !== -1 && ci === cj) {
        if (cellI === cellJ) {
          cost = straightDist;
        } else {
          const uj = cellToUIdx.get(cellJ)!;
          const d = uDistMatrix[ui * uCount + uj];
          cost = Number.isFinite(d) ? d : 25000 + straightDist * 2.5;
        }
      } else if (ci === -1 && cj === -1) {
        cost = straightDist * 1.15;
      } else if (
        sizeI < MAINLAND_COMP_MIN_CELLS &&
        sizeJ < MAINLAND_COMP_MIN_CELLS
      ) {
        cost = 3000 + straightDist * 2.0;
      } else {
        cost = 25000 + straightDist * 2.5;
      }

      matrix[i * n + j] = cost;
      matrix[j * n + i] = cost;
    }
  }

  return matrix;
}

function buildBoatCostMatrix(points: ReadonlyArray<{ x: number; y: number }>): Float32Array {
  const n = points.length;
  const fineCoords = points.map((p) => gameToGrid(p.x, p.y, FINE_SIZE));
  let minFx = FINE_SIZE - 1;
  let maxFx = 0;
  let minFy = FINE_SIZE - 1;
  let maxFy = 0;
  const uniqueFine = new Set<number>();

  for (const c of fineCoords) {
    if (c.gx < minFx) minFx = c.gx;
    if (c.gx > maxFx) maxFx = c.gx;
    if (c.gy < minFy) minFy = c.gy;
    if (c.gy > maxFy) maxFy = c.gy;
    uniqueFine.add(c.gy * FINE_SIZE + c.gx);
  }

  const boxArea = (maxFx - minFx + 128) * (maxFy - minFy + 128);
  const useCoarse = uniqueFine.size > 40 && boxArea > 48000;

  const gridSize = useCoarse ? COARSE_BOAT_SIZE : BOAT_LEG_SIZE;
  const grid = useCoarse ? getCoarseBoatGrid128() : getBoatLegGrid512();
  const cellMeters = PROJECTION.size / gridSize;
  const margin = useCoarse ? 16 : 48;

  const cellOf = new Int32Array(n);
  let minX = gridSize - 1;
  let maxX = 0;
  let minY = gridSize - 1;
  let maxY = 0;
  const uniqueCellsList: number[] = [];
  const uniqueSet = new Set<number>();

  for (let i = 0; i < n; i++) {
    const c = useCoarse
      ? { gx: fineCoords[i].gx >> 3, gy: fineCoords[i].gy >> 3 }
      : { gx: fineCoords[i].gx >> 1, gy: fineCoords[i].gy >> 1 };
    if (c.gx < minX) minX = c.gx;
    if (c.gx > maxX) maxX = c.gx;
    if (c.gy < minY) minY = c.gy;
    if (c.gy > maxY) maxY = c.gy;
    const idx = c.gy * gridSize + c.gx;
    cellOf[i] = idx;
    if (!uniqueSet.has(idx)) {
      uniqueSet.add(idx);
      uniqueCellsList.push(idx);
    }
  }

  const bMinX = Math.max(0, minX - margin);
  const bMaxX = Math.min(gridSize - 1, maxX + margin);
  const bMinY = Math.max(0, minY - margin);
  const bMaxY = Math.min(gridSize - 1, maxY + margin);

  const uCount = uniqueCellsList.length;
  const cellToUIdx = new Map<number, number>();
  for (let u = 0; u < uCount; u++) {
    cellToUIdx.set(uniqueCellsList[u], u);
  }
  const uDistMatrix = new Float32Array(uCount * uCount);

  for (let srcU = 0; srcU < uCount; srcU++) {
    const srcCell = uniqueCellsList[srcU];
    const stamp = nextSearchStamp();
    heapLen = 0;
    let remainingTargets = uCount;

    seenStamp[srcCell] = stamp;
    distBuf[srcCell] = 0;
    heapPush(srcCell, 0);

    while (heapLen > 0) {
      const topCost = heapCost[0];
      const u = heapPopNode();
      if (closedStamp[u] === stamp) continue;
      closedStamp[u] = stamp;

      const uIdx = cellToUIdx.get(u);
      if (uIdx !== undefined) {
        uDistMatrix[srcU * uCount + uIdx] = topCost * cellMeters;
        remainingTargets -= 1;
        if (remainingTargets <= 0) break;
      }

      const ux = u % gridSize;
      const uy = (u / gridSize) | 0;

      for (let d = 0; d < 8; d++) {
        const nx = ux + DX[d];
        const ny = uy + DY[d];
        if (nx < bMinX || nx > bMaxX || ny < bMinY || ny > bMaxY) continue;
        const v = ny * gridSize + nx;
        if (closedStamp[v] === stamp) continue;

        const isDiag = DX[d] !== 0 && DY[d] !== 0;
        const nextCost =
          topCost + moveStepCost(grid, gridSize, ux, uy, nx, ny, isDiag, 'boat');
        if (seenStamp[v] !== stamp || nextCost < distBuf[v]) {
          seenStamp[v] = stamp;
          distBuf[v] = nextCost;
          heapPush(v, nextCost);
        }
      }
    }
  }

  const matrix = new Float32Array(n * n);
  for (let i = 0; i < n; i++) {
    const ui = cellToUIdx.get(cellOf[i])!;
    for (let j = i + 1; j < n; j++) {
      let cost: number;
      if (cellOf[i] === cellOf[j]) {
        cost = gameDistance(points[i].x, points[i].y, points[j].x, points[j].y);
      } else {
        const uj = cellToUIdx.get(cellOf[j])!;
        cost = uDistMatrix[ui * uCount + uj];
      }
      matrix[i * n + j] = cost;
      matrix[j * n + i] = cost;
    }
  }

  return matrix;
}

/**
 * Builds a symmetric NxN terrain-weighted cost matrix (in effective meters) for
 * Nearest-Neighbor + 2-Opt optimization. Returns null for 'heli'.
 */
export function buildTravelCostMatrix(
  points: ReadonlyArray<{ x: number; y: number }>,
  vehicle: ResolvedVehicle
): Float32Array | null {
  if (vehicle === 'heli' || points.length <= 1) return null;
  if (vehicle === 'car') return buildCarCostMatrix(points);
  return buildBoatCostMatrix(points);
}

/**
 * Supercover grid traversal: checks EVERY grid cell intersected between (x0, y0) and (x1, y1),
 * including both orthogonal shared corner cells on diagonal steps so string-pulling never clips corners.
 */
function supercoverLineMatches(
  grid: Uint8Array,
  gridSize: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  predicate: (val: number) => boolean
): boolean {
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  if (!predicate(grid[y * gridSize + x])) return false;

  while (x !== x1 || y !== y1) {
    const e2 = 2 * err;
    if (e2 > -dy && e2 < dx) {
      if (!predicate(grid[y * gridSize + (x + sx)])) return false;
      if (!predicate(grid[(y + sy) * gridSize + x])) return false;
      err -= dy;
      err += dx;
      x += sx;
      y += sy;
    } else if (e2 > -dy) {
      err -= dy;
      x += sx;
    } else {
      err += dx;
      y += sy;
    }
    if (!predicate(grid[y * gridSize + x])) return false;
  }
  return true;
}

function octileHeuristic(ax: number, ay: number, bx: number, by: number): number {
  const dx = Math.abs(bx - ax);
  const dy = Math.abs(by - ay);
  return dx < dy ? dx * OCTILE_C + dy : dy * OCTILE_C + dx;
}

function perpendicularDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return Math.hypot(px - projX, py - projY);
}

function rdpSimplify(
  pts: Array<{ gx: number; gy: number }>,
  epsilon: number
): Array<{ gx: number; gy: number }> {
  if (pts.length <= 2) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;

  const stack: Array<[number, number]> = [[0, pts.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    if (end - start <= 1) continue;
    let maxDist = 0;
    let maxIdx = -1;
    const a = pts[start];
    const b = pts[end];
    for (let i = start + 1; i < end; i++) {
      const d = perpendicularDistance(pts[i].gx, pts[i].gy, a.gx, a.gy, b.gx, b.gy);
      if (d > maxDist) {
        maxDist = d;
        maxIdx = i;
      }
    }
    if (maxDist > epsilon && maxIdx !== -1) {
      keep[maxIdx] = 1;
      stack.push([start, maxIdx], [maxIdx, end]);
    }
  }

  const out: Array<{ gx: number; gy: number }> = [];
  for (let i = 0; i < pts.length; i++) {
    if (keep[i]) out.push(pts[i]);
  }
  return out;
}

/**
 * Water-safe Ramer-Douglas-Peucker simplification: preserves interior vertices whenever
 * a chord would cut across unsafe terrain.
 */
function safeRdpSimplify(
  grid: Uint8Array,
  gridSize: number,
  pts: Array<{ gx: number; gy: number }>,
  epsilon: number,
  safePredicate: (val: number) => boolean
): Array<{ gx: number; gy: number }> {
  if (pts.length <= 2) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;

  const stack: Array<[number, number]> = [[0, pts.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    if (end - start <= 1) continue;
    let maxDist = -1;
    let maxIdx = -1;
    const a = pts[start];
    const b = pts[end];
    for (let i = start + 1; i < end; i++) {
      const d = perpendicularDistance(pts[i].gx, pts[i].gy, a.gx, a.gy, b.gx, b.gy);
      if (d > maxDist) {
        maxDist = d;
        maxIdx = i;
      }
    }

    const unsafeShortcut = !supercoverLineMatches(
      grid,
      gridSize,
      a.gx,
      a.gy,
      b.gx,
      b.gy,
      safePredicate
    );
    if ((maxDist > epsilon || unsafeShortcut) && maxIdx !== -1) {
      keep[maxIdx] = 1;
      stack.push([start, maxIdx], [maxIdx, end]);
    }
  }

  const out: Array<{ gx: number; gy: number }> = [];
  for (let i = 0; i < pts.length; i++) {
    if (keep[i]) out.push(pts[i]);
  }
  return out;
}

/**
 * Theta*-style supercover visibility string-pulling along cells satisfying `predicate`.
 */
function stringPullCells(
  grid: Uint8Array,
  gridSize: number,
  cells: Array<{ gx: number; gy: number }>,
  predicate: (val: number) => boolean,
  maxLookahead = 80
): Array<{ gx: number; gy: number }> {
  if (cells.length <= 2) return cells;
  const out: Array<{ gx: number; gy: number }> = [cells[0]];
  let anchor = 0;
  while (anchor < cells.length - 1) {
    const limit = Math.min(cells.length - 1, anchor + maxLookahead);
    let picked = anchor + 1;
    for (let j = limit; j > anchor + 1; j--) {
      if (
        supercoverLineMatches(
          grid,
          gridSize,
          cells[anchor].gx,
          cells[anchor].gy,
          cells[j].gx,
          cells[j].gy,
          predicate
        )
      ) {
        picked = j;
        break;
      }
    }
    out.push(cells[picked]);
    anchor = picked;
  }
  return out;
}

/**
 * Water-safe Clamped Quadratic Bezier Corner Filleting: rounds sharp road turns into
 * smooth GPS-style curves while preserving straightaways and refusing any point over water.
 */
function filletRoadCorners(
  grid: Uint8Array,
  gridSize: number,
  pts: Array<{ x: number; y: number }>,
  maxRadiusMeters: number
): Array<{ x: number; y: number }> {
  if (pts.length <= 2) return pts;
  const out: Array<{ x: number; y: number }> = [pts[0]];

  const isGamePtDrivable = (p: { x: number; y: number }): boolean => {
    const c = gameToGrid(p.x, p.y, gridSize);
    return isDrivableCell(grid[c.gy * gridSize + c.gx]);
  };

  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];

    const ux = prev.x - curr.x;
    const uy = prev.y - curr.y;
    const len1 = Math.hypot(ux, uy);

    const vx = next.x - curr.x;
    const vy = next.y - curr.y;
    const len2 = Math.hypot(vx, vy);

    if (len1 < 8 || len2 < 8) {
      out.push(curr);
      continue;
    }

    // Cosine between incoming direction (curr - prev) and outgoing direction (next - curr)
    const cosTheta = (-ux * vx - uy * vy) / (len1 * len2);
    if (cosTheta > 0.992) {
      out.push(curr);
      continue;
    }

    const r = Math.min(len1 * 0.28, len2 * 0.28, maxRadiusMeters);
    const q0 = { x: curr.x + (ux / len1) * r, y: curr.y + (uy / len1) * r };
    const q1 = { x: curr.x + (vx / len2) * r, y: curr.y + (vy / len2) * r };
    const qMid = {
      x: 0.25 * q0.x + 0.5 * curr.x + 0.25 * q1.x,
      y: 0.25 * q0.y + 0.5 * curr.y + 0.25 * q1.y,
    };

    if (isGamePtDrivable(q0) && isGamePtDrivable(qMid) && isGamePtDrivable(q1)) {
      out.push(q0, qMid, q1);
    } else {
      out.push(curr);
    }
  }

  out.push(pts[pts.length - 1]);
  return out;
}

function runAStar(
  grid: Uint8Array,
  gridSize: number,
  startGx: number,
  startGy: number,
  goalGx: number,
  goalGy: number,
  vehicle: 'car' | 'boat',
  forbidWater: boolean,
  margin: number
): Array<{ gx: number; gy: number }> | null {
  const bMinX = Math.max(0, Math.min(startGx, goalGx) - margin);
  const bMaxX = Math.min(gridSize - 1, Math.max(startGx, goalGx) + margin);
  const bMinY = Math.max(0, Math.min(startGy, goalGy) - margin);
  const bMaxY = Math.min(gridSize - 1, Math.max(startGy, goalGy) + margin);

  const srcIdx = startGy * gridSize + startGx;
  const dstIdx = goalGy * gridSize + goalGx;
  const stamp = nextSearchStamp();
  heapLen = 0;

  seenStamp[srcIdx] = stamp;
  distBuf[srcIdx] = 0;
  parentBuf[srcIdx] = -1;
  heapPush(srcIdx, octileHeuristic(startGx, startGy, goalGx, goalGy));

  let found = false;
  while (heapLen > 0) {
    const u = heapPopNode();
    if (closedStamp[u] === stamp) continue;
    closedStamp[u] = stamp;
    if (u === dstIdx) {
      found = true;
      break;
    }

    const ux = u % gridSize;
    const uy = (u / gridSize) | 0;
    const gU = distBuf[u];
    const cFrom = grid[u];

    for (let d = 0; d < 8; d++) {
      const nx = ux + DX[d];
      const ny = uy + DY[d];
      if (nx < bMinX || nx > bMaxX || ny < bMinY || ny > bMaxY) continue;
      const v = ny * gridSize + nx;
      if (closedStamp[v] === stamp) continue;

      const cTo = grid[v];
      if (forbidWater && !isDrivableCell(cTo)) continue;

      const isDiag = DX[d] !== 0 && DY[d] !== 0;
      if (
        forbidWater &&
        isDiag &&
        isDiagonalWaterJump(grid, gridSize, ux, uy, nx, ny, cFrom, cTo)
      ) {
        continue;
      }

      const nextG =
        gU + moveStepCost(grid, gridSize, ux, uy, nx, ny, isDiag, vehicle);
      if (seenStamp[v] !== stamp || nextG < distBuf[v]) {
        seenStamp[v] = stamp;
        distBuf[v] = nextG;
        parentBuf[v] = u;
        heapPush(v, nextG + octileHeuristic(nx, ny, goalGx, goalGy));
      }
    }
  }

  if (!found) return null;

  const rawCells: Array<{ gx: number; gy: number }> = [];
  let cur = dstIdx;
  while (cur !== -1) {
    const gx = cur % gridSize;
    const gy = (cur / gridSize) | 0;
    rawCells.push({ gx, gy });
    cur = parentBuf[cur];
  }
  rawCells.reverse();
  return rawCells;
}

function classifyCellModes(
  grid: Uint8Array,
  gridSize: number,
  rawCells: Array<{ gx: number; gy: number }>,
  vehicle: 'car' | 'boat',
  forbidWater: boolean
): LegSegmentMode[] {
  const n = rawCells.length;
  const modes: LegSegmentMode[] = new Array(n);

  for (let i = 0; i < n; i++) {
    const t = grid[rawCells[i].gy * gridSize + rawCells[i].gx];
    if (vehicle === 'car') {
      modes[i] =
        t >= TERRAIN_ROAD
          ? 'road'
          : t === TERRAIN_LAND
            ? 'offroad'
            : 'water';
    } else {
      modes[i] =
        t === TERRAIN_LAND || t === TERRAIN_ROAD ? 'offroad' : 'water';
    }
  }

  if (vehicle === 'car') {
    const maxEndpointShallow = gridSize === FINE_SIZE ? 2 : 1;
    const maxMarshSandwich = gridSize === FINE_SIZE ? 10 : 5;
    const maxRoadsideOffroad = gridSize === FINE_SIZE ? 4 : 2;

    // Pass 1: In mixed crossings, absorb shallow shoreline edge pixels at endpoints
    if (!forbidWater) {
      let i = 0;
      while (i < n) {
        if (modes[i] !== 'water') {
          i++;
          continue;
        }
        const start = i;
        while (i < n && modes[i] === 'water') i++;
        const end = i - 1;
        const len = end - start + 1;
        if (len <= maxEndpointShallow && (start === 0 || end === n - 1)) {
          let allShallow = true;
          for (let k = start; k <= end; k++) {
            const t = grid[rawCells[k].gy * gridSize + rawCells[k].gx];
            if (t !== TERRAIN_SHALLOW_WATER) {
              allShallow = false;
              break;
            }
          }
          if (allShallow) {
            const neighbor =
              start > 0
                ? modes[start - 1]
                : end + 1 < n
                  ? modes[end + 1]
                  : 'offroad';
            const fill = neighbor === 'road' ? 'road' : 'offroad';
            for (let k = start; k <= end; k++) modes[k] = fill;
          }
        }
      }
    }

    // Pass 1.5: Collapse narrow (<= 240m) marsh islets sandwiched between water runs
    {
      let i = 0;
      while (i < n) {
        if (modes[i] !== 'offroad') {
          i++;
          continue;
        }
        const start = i;
        while (i < n && modes[i] === 'offroad') i++;
        const end = i - 1;
        const len = end - start + 1;
        if (
          len <= maxMarshSandwich &&
          start > 0 &&
          modes[start - 1] === 'water' &&
          end + 1 < n &&
          modes[end + 1] === 'water'
        ) {
          for (let k = start; k <= end; k++) modes[k] = 'water';
        }
      }
    }

    // Pass 2: Absorb short (<= 96m) roadside off-road stretches bordering 'road'
    let i = 0;
    while (i < n) {
      if (modes[i] !== 'offroad') {
        i++;
        continue;
      }
      const start = i;
      while (i < n && modes[i] === 'offroad') i++;
      const end = i - 1;
      const len = end - start + 1;
      if (len <= maxRoadsideOffroad) {
        const leftIsRoad = start > 0 && modes[start - 1] === 'road';
        const rightIsRoad = end + 1 < n && modes[end + 1] === 'road';
        if (leftIsRoad || rightIsRoad) {
          for (let k = start; k <= end; k++) modes[k] = 'road';
        }
      }
    }
  } else {
    // Boat mode: absorb 1-cell shoreline off-road pixels into 'water'
    let i = 0;
    while (i < n) {
      if (modes[i] !== 'offroad') {
        i++;
        continue;
      }
      const start = i;
      while (i < n && modes[i] === 'offroad') i++;
      const end = i - 1;
      const len = end - start + 1;
      if (len <= 1) {
        const leftIsWater = start > 0 && modes[start - 1] === 'water';
        const rightIsWater = end + 1 < n && modes[end + 1] === 'water';
        if (leftIsWater || rightIsWater) {
          for (let k = start; k <= end; k++) modes[k] = 'water';
        }
      }
    }
  }

  return modes;
}

function buildSegmentsFromPath(
  grid: Uint8Array,
  gridSize: number,
  from: RoutePoint2D,
  to: RoutePoint2D,
  rawCells: Array<{ gx: number; gy: number }>,
  modes: LegSegmentMode[]
): {
  segments: RouteLegSegment[];
  flatPath: [number, number][];
  routedDistance: number;
} {
  const n = rawCells.length;
  const cellMeters = PROJECTION.size / gridSize;
  const runs: Array<{ mode: LegSegmentMode; start: number; end: number }> = [];
  let rStart = 0;
  for (let i = 1; i <= n; i++) {
    if (i === n || modes[i] !== modes[rStart]) {
      runs.push({ mode: modes[rStart], start: rStart, end: i - 1 });
      rStart = i;
    }
  }

  const segments: RouteLegSegment[] = [];
  const allGamePts: Array<{ x: number; y: number }> = [];
  const flatPath: [number, number][] = [];

  for (let rIdx = 0; rIdx < runs.length; rIdx++) {
    const run = runs[rIdx];
    const isFirstRun = rIdx === 0;
    const isLastRun = rIdx === runs.length - 1;

    const sliceCells = rawCells.slice(run.start, run.end + 1);
    let simplified: Array<{ gx: number; gy: number }>;

    if (run.mode === 'road') {
      const pulled = stringPullCells(
        grid,
        gridSize,
        sliceCells,
        (v) => v >= TERRAIN_ROAD,
        80
      );
      simplified = safeRdpSimplify(grid, gridSize, pulled, 0.55, isDrivableCell);
    } else if (run.mode === 'offroad') {
      const pulled = stringPullCells(
        grid,
        gridSize,
        sliceCells,
        isDrivableCell,
        80
      );
      simplified = safeRdpSimplify(grid, gridSize, pulled, 0.45, isDrivableCell);
    } else {
      const pulled = stringPullCells(
        grid,
        gridSize,
        sliceCells,
        isWaterNavigableCell,
        80
      );
      simplified = rdpSimplify(pulled, 0.45);
    }

    let runGamePts: Array<{ x: number; y: number }> = [];
    const pushGamePt = (pt: { x: number; y: number }) => {
      const prev = runGamePts[runGamePts.length - 1];
      if (prev && Math.hypot(prev.x - pt.x, prev.y - pt.y) < 0.5) return;
      runGamePts.push(pt);
    };

    if (!isFirstRun && allGamePts.length > 0) {
      pushGamePt(allGamePts[allGamePts.length - 1]);
    }

    for (let k = 0; k < simplified.length; k++) {
      const isGlobalFirst = isFirstRun && k === 0;
      const isGlobalLast = isLastRun && k === simplified.length - 1;
      if (isGlobalFirst) {
        pushGamePt({ x: from.x, y: from.y });
      } else if (isGlobalLast) {
        pushGamePt({ x: to.x, y: to.y });
      } else {
        const pt = gridCenterToGame(simplified[k].gx, simplified[k].gy, gridSize);
        if (
          (isFirstRun &&
            gameDistance(pt.x, pt.y, from.x, from.y) < cellMeters * 0.45) ||
          (isLastRun &&
            gameDistance(pt.x, pt.y, to.x, to.y) < cellMeters * 0.45)
        ) {
          continue;
        }
        pushGamePt(pt);
      }
    }

    if (runGamePts.length < 2 && isLastRun) {
      pushGamePt({ x: to.x, y: to.y });
    }

    if (run.mode === 'road' && runGamePts.length >= 3) {
      runGamePts = filletRoadCorners(grid, gridSize, runGamePts, 36);
      runGamePts = filletRoadCorners(grid, gridSize, runGamePts, 18);
    }

    if (runGamePts.length >= 2) {
      const coords: [number, number][] = runGamePts.map((pt) =>
        gameToLngLat(pt.x, pt.y)
      );
      if (isFirstRun) coords[0] = [from.lng, from.lat];
      if (isLastRun) coords[coords.length - 1] = [to.lng, to.lat];

      segments.push({ mode: run.mode, coordinates: coords });
      for (let g = 0; g < runGamePts.length; g++) {
        allGamePts.push(runGamePts[g]);
        const prevFlat = flatPath[flatPath.length - 1];
        if (
          !prevFlat ||
          Math.abs(prevFlat[0] - coords[g][0]) > 1e-11 ||
          Math.abs(prevFlat[1] - coords[g][1]) > 1e-11
        ) {
          flatPath.push(coords[g]);
        }
      }
    }
  }

  let routedDistance = 0;
  for (let i = 1; i < allGamePts.length; i++) {
    routedDistance += gameDistance(
      allGamePts[i - 1].x,
      allGamePts[i - 1].y,
      allGamePts[i].x,
      allGamePts[i].y
    );
  }

  return { segments, flatPath, routedDistance };
}

/**
 * Computes the actual physical travel leg between two stops using 1024x1024 road-favoring
 * A* with GPS-smooth road curves (for Car), 512x512 waterway A* (for Boat), or direct flight (for Heli).
 */
export function computeLegRoute(
  from: RoutePoint2D,
  to: RoutePoint2D,
  vehicle: ResolvedVehicle
): ComputedLegRoute {
  const straightDist = gameDistance(from.x, from.y, to.x, to.y);

  if (vehicle === 'heli' || straightDist < 1) {
    const mode: LegSegmentMode =
      vehicle === 'heli' ? 'air' : vehicle === 'boat' ? 'water' : 'road';
    return {
      distance: straightDist,
      segments:
        straightDist >= 1
          ? [{ mode, coordinates: [[from.lng, from.lat], [to.lng, to.lat]] }]
          : [],
      requiresWaterCrossing: false,
      hasOffroad: false,
      detourRatio: 1,
    };
  }

  const fineGrid = decodeTerrainGrid();

  if (vehicle === 'car') {
    const start = gameToGrid(from.x, from.y, FINE_SIZE);
    const goal = gameToGrid(to.x, to.y, FINE_SIZE);

    const directRoad = supercoverLineMatches(
      fineGrid,
      FINE_SIZE,
      start.gx,
      start.gy,
      goal.gx,
      goal.gy,
      (v) => v >= TERRAIN_ROAD
    );
    const shortNoWater =
      straightDist < 100 &&
      supercoverLineMatches(
        fineGrid,
        FINE_SIZE,
        start.gx,
        start.gy,
        goal.gx,
        goal.gy,
        isDrivableCell
      );

    if (directRoad || shortNoWater) {
      return {
        distance: straightDist,
        segments: [
          {
            mode: 'road',
            coordinates: [
              [from.lng, from.lat],
              [to.lng, to.lat],
            ],
          },
        ],
        requiresWaterCrossing: false,
        hasOffroad: false,
        detourRatio: 1,
      };
    }

    const comps = getDrivableComponents();
    const compSizes = getDrivableComponentSizes();
    const srcSnap = snapToDrivableCell(fineGrid, start.gx, start.gy, FINE_SIZE);
    const dstSnap = snapToDrivableCell(fineGrid, goal.gx, goal.gy, FINE_SIZE);
    const srcComp = srcSnap ? comps[srcSnap.idx] : -1;
    const dstComp = dstSnap ? comps[dstSnap.idx] : -1;
    const srcSize = srcComp !== -1 ? compSizes[srcComp] : 0;
    const dstSize = dstComp !== -1 ? compSizes[dstComp] : 0;
    const sameLandmass = srcComp !== -1 && srcComp === dstComp;
    const islandHopAsBoat =
      !sameLandmass &&
      srcSize < MAINLAND_COMP_MIN_CELLS &&
      dstSize < MAINLAND_COMP_MIN_CELLS;

    if (islandHopAsBoat) {
      const boatGrid = getBoatLegGrid512();
      const bStart = gameToGrid(from.x, from.y, BOAT_LEG_SIZE);
      const bGoal = gameToGrid(to.x, to.y, BOAT_LEG_SIZE);
      const rawCells =
        runAStar(
          boatGrid,
          BOAT_LEG_SIZE,
          bStart.gx,
          bStart.gy,
          bGoal.gx,
          bGoal.gy,
          'boat',
          false,
          96
        ) ??
        runAStar(
          boatGrid,
          BOAT_LEG_SIZE,
          bStart.gx,
          bStart.gy,
          bGoal.gx,
          bGoal.gy,
          'boat',
          false,
          BOAT_LEG_SIZE
        );

      if (rawCells && rawCells.length > 0) {
        const modes = classifyCellModes(
          boatGrid,
          BOAT_LEG_SIZE,
          rawCells,
          'boat',
          false
        );
        const { segments, flatPath, routedDistance } = buildSegmentsFromPath(
          boatGrid,
          BOAT_LEG_SIZE,
          from,
          to,
          rawCells,
          modes
        );
        const requiresWaterCrossing = segments.some((s) => s.mode === 'water');
        const hasOffroad = segments.some((s) => s.mode === 'offroad');
        const dist = Math.max(straightDist, routedDistance);
        return {
          distance: dist,
          path: flatPath.length > 2 ? flatPath : undefined,
          segments,
          requiresWaterCrossing,
          hasOffroad,
          detourRatio: Math.max(1, dist / Math.max(1, straightDist)),
        };
      }
    }

    let rawCells: Array<{ gx: number; gy: number }> | null = null;
    if (sameLandmass && srcSnap && dstSnap) {
      rawCells =
        runAStar(
          fineGrid,
          FINE_SIZE,
          srcSnap.gx,
          srcSnap.gy,
          dstSnap.gx,
          dstSnap.gy,
          'car',
          true,
          160
        ) ??
        runAStar(
          fineGrid,
          FINE_SIZE,
          srcSnap.gx,
          srcSnap.gy,
          dstSnap.gx,
          dstSnap.gy,
          'car',
          true,
          FINE_SIZE
        );
    } else {
      rawCells =
        runAStar(
          fineGrid,
          FINE_SIZE,
          start.gx,
          start.gy,
          goal.gx,
          goal.gy,
          'car',
          false,
          160
        ) ??
        runAStar(
          fineGrid,
          FINE_SIZE,
          start.gx,
          start.gy,
          goal.gx,
          goal.gy,
          'car',
          false,
          FINE_SIZE
        );
    }

    if (!rawCells || rawCells.length === 0) {
      const hasWater = !supercoverLineMatches(
        fineGrid,
        FINE_SIZE,
        start.gx,
        start.gy,
        goal.gx,
        goal.gy,
        isDrivableCell
      );
      return {
        distance: straightDist,
        segments: [
          {
            mode: hasWater ? 'water' : 'offroad',
            coordinates: [
              [from.lng, from.lat],
              [to.lng, to.lat],
            ],
          },
        ],
        requiresWaterCrossing: hasWater,
        hasOffroad: !hasWater,
        detourRatio: 1,
      };
    }

    const modes = classifyCellModes(
      fineGrid,
      FINE_SIZE,
      rawCells,
      'car',
      sameLandmass
    );
    const { segments, flatPath, routedDistance } = buildSegmentsFromPath(
      fineGrid,
      FINE_SIZE,
      from,
      to,
      rawCells,
      modes
    );

    const requiresWaterCrossing = segments.some((s) => s.mode === 'water');
    const hasOffroad = segments.some((s) => s.mode === 'offroad');
    const dist = Math.max(straightDist, routedDistance);

    return {
      distance: dist,
      path: flatPath.length > 2 ? flatPath : undefined,
      segments,
      requiresWaterCrossing,
      hasOffroad,
      detourRatio: Math.max(1, dist / Math.max(1, straightDist)),
    };
  }

  // Boat mode (uses fast 512x512 water- and bridge-preserving grid)
  const boatGrid = getBoatLegGrid512();
  const bStart = gameToGrid(from.x, from.y, BOAT_LEG_SIZE);
  const bGoal = gameToGrid(to.x, to.y, BOAT_LEG_SIZE);

  const directWater = supercoverLineMatches(
    boatGrid,
    BOAT_LEG_SIZE,
    bStart.gx,
    bStart.gy,
    bGoal.gx,
    bGoal.gy,
    isWaterNavigableCell
  );
  if (directWater) {
    return {
      distance: straightDist,
      segments: [
        {
          mode: 'water',
          coordinates: [
            [from.lng, from.lat],
            [to.lng, to.lat],
          ],
        },
      ],
      requiresWaterCrossing: false,
      hasOffroad: false,
      detourRatio: 1,
    };
  }

  const rawCells =
    runAStar(
      boatGrid,
      BOAT_LEG_SIZE,
      bStart.gx,
      bStart.gy,
      bGoal.gx,
      bGoal.gy,
      'boat',
      false,
      96
    ) ??
    runAStar(
      boatGrid,
      BOAT_LEG_SIZE,
      bStart.gx,
      bStart.gy,
      bGoal.gx,
      bGoal.gy,
      'boat',
      false,
      BOAT_LEG_SIZE
    );

  if (!rawCells || rawCells.length === 0) {
    return {
      distance: straightDist,
      segments: [
        {
          mode: 'water',
          coordinates: [
            [from.lng, from.lat],
            [to.lng, to.lat],
          ],
        },
      ],
      requiresWaterCrossing: false,
      hasOffroad: false,
      detourRatio: 1,
    };
  }

  const modes = classifyCellModes(
    boatGrid,
    BOAT_LEG_SIZE,
    rawCells,
    'boat',
    false
  );
  const { segments, flatPath, routedDistance } = buildSegmentsFromPath(
    boatGrid,
    BOAT_LEG_SIZE,
    from,
    to,
    rawCells,
    modes
  );
  const hasOffroad = segments.some((s) => s.mode === 'offroad');
  const dist = Math.max(straightDist, routedDistance);

  return {
    distance: dist,
    path: flatPath.length > 2 ? flatPath : undefined,
    segments,
    requiresWaterCrossing: false,
    hasOffroad,
    detourRatio: Math.max(1, dist / Math.max(1, straightDist)),
  };
}
