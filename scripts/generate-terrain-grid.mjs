import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { PMTiles } from 'pmtiles';

const DAY_PMTILES_URL = 'https://map-tiles.b-cdn.net/assets/gtavi/day.pmtiles';
const NIGHT_PMTILES_URL = 'https://map-tiles.b-cdn.net/assets/gtavi/night_v2.pmtiles';
const OUTPUT_FILE = path.resolve('src/data/leonidaTerrainGrid.ts');
const BASE_TX = 2032;
const BASE_TY = 2032;
const TILE_SPAN = 16; // 16x16 z=12 tiles = 256 tiles covering full Leonida map

async function fetchTilesetZ12(url, label) {
  const p = new PMTiles(url);
  const coords = [];
  for (let dy = 0; dy < TILE_SPAN; dy++) {
    for (let dx = 0; dx < TILE_SPAN; dx++) {
      coords.push({ dx, dy, tx: BASE_TX + dx, ty: BASE_TY + dy });
    }
  }

  const map = new Map();
  const CONCURRENCY = 32;
  for (let i = 0; i < coords.length; i += CONCURRENCY) {
    const batch = coords.slice(i, i + CONCURRENCY);
    const loaded = await Promise.all(
      batch.map(async (c) => {
        const res = await p.getZxy(12, c.tx, c.ty);
        return {
          key: `${c.dx},${c.dy}`,
          buf: res?.data ? Buffer.from(res.data) : null,
        };
      })
    );
    for (const item of loaded) {
      if (item.buf) map.set(item.key, item.buf);
    }
    process.stdout.write(
      `\rFetched ${label} z=12 tiles: ${Math.min(coords.length, i + CONCURRENCY)}/${coords.length}`
    );
  }
  console.log('');
  return map;
}

const [dayMap, nightMap] = await Promise.all([
  fetchTilesetZ12(DAY_PMTILES_URL, 'day'),
  fetchTilesetZ12(NIGHT_PMTILES_URL, 'night_v2'),
]);

const chunks = [];
let pairedCount = 0;
for (let dy = 0; dy < TILE_SPAN; dy++) {
  for (let dx = 0; dx < TILE_SPAN; dx++) {
    const key = `${dx},${dy}`;
    const db = dayMap.get(key);
    const nb = nightMap.get(key);
    if (!db || !nb) continue;
    pairedCount++;
    const hdr = Buffer.alloc(10);
    hdr[0] = dx;
    hdr[1] = dy;
    hdr.writeUInt32LE(db.length, 2);
    hdr.writeUInt32LE(nb.length, 6);
    chunks.push(hdr, db, nb);
  }
}
console.log(`Paired valid z=12 tiles: ${pairedCount} / ${TILE_SPAN * TILE_SPAN}`);

const pyScript = `
import sys, struct, json
from io import BytesIO
from PIL import Image
from collections import deque

data = sys.stdin.buffer.read()
off = 0
G = 1024 # 16 tiles * 64 cells/tile (4x4 px/cell = 24m/cell)
# 0=DEEP_WATER, 1=SHALLOW_WATER, 2=LAND, 3=ROAD, 4=BRIDGE
grid = [[0] * G for _ in range(G)]

while off < len(data):
    tx, ty, dlen, nlen = struct.unpack_from('<BBII', data, off)
    off += 10
    dimg = Image.open(BytesIO(data[off:off + dlen])).convert('RGB')
    off += dlen
    nimg = Image.open(BytesIO(data[off:off + nlen])).convert('RGB')
    off += nlen
    dpx = dimg.load()
    npx = nimg.load()

    for cy in range(64):
        by = cy * 4
        gy = ty * 64 + cy
        for cx in range(64):
            bx = cx * 4
            gx = tx * 64 + cx
            deep = 0
            shallow = 0
            land = 0
            road = 0
            for dy in range(4):
                py_ = by + dy
                for dx in range(4):
                    dr, dg, db = dpx[bx + dx, py_]
                    nr, ng, nb = npx[bx + dx, py_]
                    if (dr >= 188 and dg >= 182 and nr >= 82 and ng >= 82) or (
                        dr >= 165 and dg >= 160 and db >= 145 and nr >= 70 and ng >= 70 and nb >= 78 and (nb - nr) <= 32
                    ):
                        road += 1
                    elif nb - ng >= 30 and nb - nr >= 34 and nr <= 46 and ng <= 50 and db - dr >= 52:
                        deep += 1
                    elif (nb - ng >= 16 and nb - nr >= 22 and db - dr >= 30 and nr <= 78 and ng <= 84) or (
                        db - dr >= 40 and db >= dg and nb - nr >= 26 and nb - ng >= 14 and nr <= 76
                    ):
                        shallow += 1
                    else:
                        land += 1

            water = deep + shallow
            # Out of 16 pixels (4x4):
            if road >= 2:
                grid[gy][gx] = 4 if water >= 6 else 3
            elif land >= 9:
                grid[gy][gx] = 2
            elif shallow >= deep and shallow >= 4:
                grid[gy][gx] = 1
            else:
                grid[gy][gx] = 0

counts = [0, 0, 0, 0, 0]
for row in grid:
    for v in row:
        counts[v] += 1
print('Grid 1024x1024 counts (DEEP, SHALLOW, LAND, ROAD, BRIDGE):', counts)

# Connected component verification (LAND=2, ROAD=3, BRIDGE=4), with diagonal water-jump guard
comp = [[-1] * G for _ in range(G)]
cid = 0
comp_sizes = {}
for y in range(G):
    for x in range(G):
        if grid[y][x] >= 2 and comp[y][x] == -1:
            q = deque([(x, y)])
            comp[y][x] = cid
            sz = 0
            while q:
                cx, cy = q.popleft()
                sz += 1
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        if dx == 0 and dy == 0:
                            continue
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < G and 0 <= ny < G and grid[ny][nx] >= 2 and comp[ny][nx] == -1:
                            if dx != 0 and dy != 0:
                                if grid[cy][nx] < 2 and grid[ny][cx] < 2 and not (grid[cy][cx] >= 3 and grid[ny][nx] >= 3):
                                    continue
                            comp[ny][nx] = cid
                            q.append((nx, ny))
            comp_sizes[cid] = sz
            cid += 1

print('Drivable components:', cid, 'Largest 5:', sorted(comp_sizes.items(), key=lambda kv: -kv[1])[:5])

def to_cell(x, y):
    return max(0, min(G - 1, int((x + 15872) / 24576 * G))), max(0, min(G - 1, int((13312 - y) / 24576 * G)))

checks = [
    ('Vice City', -673, -391),
    ('Vice Beach', 1354, 889),
    ('Hamlet', -2743, -3297),
    ('Key Lento', -2609, -6326),
    ('Abismo Key', -4296, -7458),
    ('Maroon Key', -4530, -6770),
    ('Permit Keys', -5808, -6281),
    ('Mile Zero Air Station', -6954, -6656),
    ('Grassrivers Center', -3601, -4430),
    ('Port Gellhorn', -6501, 3968),
    ('Ambrosia', -2852, 3901),
    ('Mount Kalaga', -3572, 6615),
    ('Sharktooth Island', 133, 5294),
    ('Leonida Bay (deep)', -5633, -5145),
]
for name, x, y in checks:
    gx, gy = to_cell(x, y)
    c = comp[gy][gx]
    near_c = c
    if near_c == -1:
        for r_rad in (1, 2, 3, 4):
            for dy in range(-r_rad, r_rad + 1):
                for dx in range(-r_rad, r_rad + 1):
                    nx, ny = gx + dx, gy + dy
                    if 0 <= nx < G and 0 <= ny < G and comp[ny][nx] != -1:
                        near_c = comp[ny][nx]
                        break
                if near_c != -1:
                    break
            if near_c != -1:
                break
    print(f'  {name:24s} ({gx:3d},{gy:3d}) cell={grid[gy][gx]} comp={c} near_comp={near_c}')

# RLE encode: 0 -> 'D', 1 -> 'S', 2 -> 'L', 3 -> 'R', 4 -> 'B'
chars = 'DSLRB'
flat = [grid[y][x] for y in range(G) for x in range(G)]
out = []
prev = flat[0]
run = 1
for v in flat[1:]:
    if v == prev:
        run += 1
    else:
        out.append((str(run) if run > 1 else '') + chars[prev])
        prev = v
        run = 1
out.append((str(run) if run > 1 else '') + chars[prev])
rle = ''.join(out)
print('RLE length:', len(rle))
print('RLE_JSON:' + json.dumps(rle))
`;

const pyRes = spawnSync('python', ['-c', pyScript], {
  input: Buffer.concat(chunks),
  encoding: 'utf8',
  maxBuffer: 25 * 1024 * 1024,
});

if (pyRes.status !== 0) {
  console.error(pyRes.stderr);
  process.exit(1);
}

const lines = pyRes.stdout.trim().split(/\r?\n/);
let rle = '';
for (const line of lines) {
  if (line.startsWith('RLE_JSON:')) {
    rle = JSON.parse(line.slice('RLE_JSON:'.length));
  } else {
    console.log(line);
  }
}

if (!rle) {
  console.error('Missing RLE output from Python!');
  process.exit(1);
}

const tsSource = `/**
 * Auto-generated 1024x1024 dual-spectrum Leonida terrain, road & bridge grid built from
 * day.pmtiles + night_v2.pmtiles (zoom 12, 24m/cell).
 * Regenerate anytime with: node scripts/generate-terrain-grid.mjs
 */
export const TERRAIN_GRID_SIZE = 1024;
export const TERRAIN_CELL_METERS = 24576 / TERRAIN_GRID_SIZE; // 24 game units (~meters) per cell

export const TERRAIN_DEEP_WATER = 0;
export const TERRAIN_SHALLOW_WATER = 1;
export const TERRAIN_LAND = 2;
export const TERRAIN_ROAD = 3;
export const TERRAIN_BRIDGE = 4;

export const TERRAIN_GRID_RLE = ${JSON.stringify(rle)};

let decodedCache: Uint8Array | null = null;

/**
 * Decodes and caches the 1024x1024 terrain grid
 * (0 = deep water, 1 = shallow water, 2 = land, 3 = road, 4 = bridge).
 */
export function decodeTerrainGrid(): Uint8Array {
  if (decodedCache) return decodedCache;
  const grid = new Uint8Array(TERRAIN_GRID_SIZE * TERRAIN_GRID_SIZE);
  let idx = 0;
  let run = 0;
  for (let i = 0; i < TERRAIN_GRID_RLE.length; i++) {
    const code = TERRAIN_GRID_RLE.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      run = run * 10 + (code - 48);
    } else {
      let val = TERRAIN_DEEP_WATER;
      if (code === 83) val = TERRAIN_SHALLOW_WATER; // 'S'
      else if (code === 76) val = TERRAIN_LAND; // 'L'
      else if (code === 82) val = TERRAIN_ROAD; // 'R'
      else if (code === 66) val = TERRAIN_BRIDGE; // 'B'
      const count = run > 0 ? run : 1;
      grid.fill(val, idx, idx + count);
      idx += count;
      run = 0;
    }
  }
  decodedCache = grid;
  return grid;
}
`;

fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
fs.writeFileSync(OUTPUT_FILE, tsSource, 'utf8');
console.log(`Wrote ${OUTPUT_FILE} (${Buffer.byteLength(tsSource, 'utf8')} bytes)`);
