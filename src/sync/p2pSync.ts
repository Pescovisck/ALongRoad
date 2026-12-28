import {
  mergeAppStates,
  parseBackupJson,
  sanitizeAppState,
} from '../state/store';
import type { AppState, CustomPin } from '../types';

export type SyncRole = 'host' | 'guest';
export type P2PSyncMode = 'merge' | 'send' | 'pull';
export type SyncStatus =
  | 'idle'
  | 'starting'
  | 'waiting'
  | 'connecting'
  | 'connected'
  | 'synced'
  | 'error';

export interface SyncRemovedDiff {
  completedMarkers?: string[];
  completedSubItems?: string[];
  completedVaults?: string[];
  completedMeditationsPartner?: string[];
  completedMissions?: string[];
  completedVideoGames?: string[];
  completedTrophies?: string[];
  customPinIds?: string[];
}

interface CompactProgress {
  m?: string[];
  s?: string[];
  v?: string[];
  mp?: string[];
  ms?: string[];
  vg?: string[];
  t?: string[];
  mc?: Record<string, number>;
  cp?: CustomPin[];
}

interface SyncPacket {
  kind: 'join' | 'hello' | 'update' | 'bye';
  from: string;
  target?: string;
  role?: SyncRole;
  syncMode?: P2PSyncMode;
  compact?: CompactProgress;
  removed?: SyncRemovedDiff;
}

const SYNC_RELAYS = [
  'wss://relay.primal.net',
  'wss://bucket.coracle.social',
  'wss://nos.lol',
  'wss://fanfares.nostr1.com',
  'wss://relay.snort.social',
  'wss://nostr-01.yakihonne.com',
  'wss://nostr.data.haus',
];

const URL_SAFE_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const SNAP_RE = /^(?:2\.)?[A-Za-z0-9_-]{12,120000}$/;
const CHUNK_CHAR_LIMIT = 20000;
const CHUNK_TTL_MS = 30000;
const GUEST_JOIN_RETRY_MS = 2500;
const RELAY_CONNECT_TIMEOUT_MS = 8000;

const TRUE_MAP_KEYS = [
  'completedMarkers',
  'completedSubItems',
  'completedVaults',
  'completedMeditationsPartner',
  'completedMissions',
  'completedVideoGames',
  'completedTrophies',
] as const;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function randomToken(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += URL_SAFE_ALPHABET[bytes[i] & 63];
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const padded = b64url
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(b64url.length / 4) * 4, '=');
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function readAllBytes(
  stream: ReadableStream<Uint8Array>
): Promise<Uint8Array<ArrayBuffer>> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
    }
  }
  const buffer = new ArrayBuffer(total);
  const out = new Uint8Array(buffer);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

/**
 * Safe concurrent stream transform (avoids WebKit/Safari early-close truncation bugs
 * that can happen with Blob.stream().pipeThrough on small payloads).
 */
async function transformBytes(
  input: Uint8Array<ArrayBuffer>,
  stream: TransformStream<Uint8Array, Uint8Array>
): Promise<Uint8Array<ArrayBuffer>> {
  const writer = stream.writable.getWriter();
  const writePromise = (async () => {
    await writer.write(input);
    await writer.close();
  })();
  const readPromise = readAllBytes(stream.readable);
  const [, out] = await Promise.all([writePromise, readPromise]);
  return out;
}

function packCompactProgress(state: AppState): CompactProgress {
  const out: CompactProgress = {};
  const m = Object.keys(state.completedMarkers);
  if (m.length > 0) out.m = m;
  const s = Object.keys(state.completedSubItems);
  if (s.length > 0) out.s = s;
  const v = Object.keys(state.completedVaults);
  if (v.length > 0) out.v = v;
  const mp = Object.keys(state.completedMeditationsPartner);
  if (mp.length > 0) out.mp = mp;
  const ms = Object.keys(state.completedMissions);
  if (ms.length > 0) out.ms = ms;
  const vg = Object.keys(state.completedVideoGames);
  if (vg.length > 0) out.vg = vg;
  const t = Object.keys(state.completedTrophies);
  if (t.length > 0) out.t = t;
  if (Object.keys(state.manualCounts).length > 0) {
    out.mc = state.manualCounts;
  }
  if (state.customPins.length > 0) {
    out.cp = state.customPins;
  }
  return out;
}

function unpackCompactProgress(raw: unknown): AppState {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error('Invalid compact progress payload.');
  }
  const obj = raw as Record<string, unknown>;
  const listToMap = (val: unknown): Record<string, true> => {
    const map: Record<string, true> = {};
    if (!Array.isArray(val)) return map;
    for (const item of val) {
      if (typeof item === 'string' && item.length > 0) {
        map[item] = true;
      }
    }
    return map;
  };

  return sanitizeAppState({
    completedMarkers: listToMap(obj.m),
    completedSubItems: listToMap(obj.s),
    completedVaults: listToMap(obj.v),
    completedMeditationsPartner: listToMap(obj.mp),
    completedMissions: listToMap(obj.ms),
    completedVideoGames: listToMap(obj.vg),
    completedTrophies: listToMap(obj.t),
    manualCounts: obj.mc ?? {},
    customPins: Array.isArray(obj.cp) ? obj.cp : [],
  });
}

function concatPrefix(
  prefixByte: number,
  bytes: Uint8Array
): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(bytes.byteLength + 1);
  const out = new Uint8Array(buffer);
  out[0] = prefixByte;
  out.set(bytes, 1);
  return out;
}

async function deriveRoomCrypto(roomId: string, password: string): Promise<{
  topicHex: string;
  eventKind: number;
  aesKey: CryptoKey;
}> {
  const topicInput = textEncoder.encode(`alr-sync-v2:${roomId}`);
  const topicDigest = new Uint8Array(
    await crypto.subtle.digest('SHA-256', topicInput)
  );
  const topicHex = bytesToHex(topicDigest.subarray(0, 16)); // 32 hex chars

  // NIP-16 ephemeral kind in 20000..28999 (relays route in memory, never store to disk)
  const kindNum =
    ((topicDigest[0] << 24) |
      (topicDigest[1] << 16) |
      (topicDigest[2] << 8) |
      topicDigest[3]) >>>
    0;
  const eventKind = 20000 + (kindNum % 9000);

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(password),
    'HKDF',
    false,
    ['deriveKey']
  );
  const aesKey = await crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: topicInput,
      info: textEncoder.encode('aes-256-gcm'),
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  return { topicHex, eventKind, aesKey };
}

async function encryptMessage(
  aesKey: CryptoKey,
  jsonString: string
): Promise<string> {
  const rawBytes = textEncoder.encode(jsonString);
  let payload: Uint8Array<ArrayBuffer>;
  if (typeof CompressionStream === 'function') {
    const gz = await transformBytes(
      rawBytes,
      new CompressionStream('gzip') as unknown as TransformStream<
        Uint8Array,
        Uint8Array
      >
    );
    payload = concatPrefix(0x01, gz);
  } else {
    payload = concatPrefix(0x00, rawBytes);
  }

  const iv = new Uint8Array(new ArrayBuffer(12));
  crypto.getRandomValues(iv);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, payload)
  );

  const combined = new Uint8Array(new ArrayBuffer(iv.byteLength + cipher.byteLength));
  combined.set(iv, 0);
  combined.set(cipher, iv.byteLength);
  return bytesToBase64Url(combined);
}

async function decryptMessage(
  aesKey: CryptoKey,
  b64: string
): Promise<string | null> {
  try {
    const combined = base64UrlToBytes(b64);
    if (combined.byteLength <= 13) return null;
    const iv = combined.subarray(0, 12);
    const cipher = combined.subarray(12);
    const decrypted = new Uint8Array(
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, cipher)
    );
    const flag = decrypted[0];
    const body = decrypted.subarray(1);
    if (flag === 0x01) {
      if (typeof DecompressionStream !== 'function') return null;
      const copyBuf = new ArrayBuffer(body.byteLength);
      const copy = new Uint8Array(copyBuf);
      copy.set(body);
      const unzipped = await transformBytes(
        copy,
        new DecompressionStream('gzip') as unknown as TransformStream<
          Uint8Array,
          Uint8Array
        >
      );
      return textDecoder.decode(unzipped);
    }
    if (flag === 0x00) {
      return textDecoder.decode(body);
    }
    return null;
  } catch {
    return null;
  }
}

export function generateSyncCredentials(): {
  roomId: string;
  password: string;
} {
  return {
    roomId: randomToken(12),
    password: randomToken(24),
  };
}

export function buildP2PSyncUrl(roomId: string, password: string): string {
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';
  return `${base}#sync-p2p=${roomId}.${password}`;
}

export async function generateQrDataUrl(url: string): Promise<string> {
  const QRCode = await import('qrcode');
  return QRCode.toDataURL(url, {
    width: 240,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#15101d',
      light: '#ffffff',
    },
  });
}

export function parseSyncHash(
  hash: string
):
  | { kind: 'p2p'; roomId: string; password: string }
  | { kind: 'snapshot'; payload: string }
  | null {
  if (!hash) return null;
  const trimmed = hash.startsWith('#') ? hash.slice(1) : hash;

  if (trimmed.startsWith('sync-p2p=')) {
    const value = trimmed.slice('sync-p2p='.length).trim();
    const dotIdx = value.indexOf('.');
    if (dotIdx <= 0) return null;
    const roomId = value.slice(0, dotIdx);
    const password = value.slice(dotIdx + 1);
    if (!ID_RE.test(roomId) || !ID_RE.test(password)) return null;
    return { kind: 'p2p', roomId, password };
  }

  if (trimmed.startsWith('sync-snap=')) {
    const payload = trimmed.slice('sync-snap='.length).replace(/\s+/g, '');
    if (!SNAP_RE.test(payload)) return null;
    return { kind: 'snapshot', payload };
  }

  return null;
}

function sortedKeys(obj: Record<string, unknown>): string[] {
  return Object.keys(obj).sort();
}

/**
 * Deterministic canonical fingerprint of progress fields (excluding local UI settings
 * and category visibility filters) to prevent echo loops during live sync.
 */
export function progressFingerprint(state: AppState): string {
  const manualEntries = sortedKeys(state.manualCounts).map((k) => [
    k,
    state.manualCounts[k],
  ]);
  const pinEntries = [...state.customPins]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((p) => [p.id, p.title, p.note, p.x, p.y, p.createdAt]);

  return JSON.stringify({
    m: sortedKeys(state.completedMarkers),
    s: sortedKeys(state.completedSubItems),
    v: sortedKeys(state.completedVaults),
    mp: sortedKeys(state.completedMeditationsPartner),
    ms: sortedKeys(state.completedMissions),
    vg: sortedKeys(state.completedVideoGames),
    t: sortedKeys(state.completedTrophies),
    mc: manualEntries,
    cp: pinEntries,
  });
}

function hasAnyRemoved(diff: SyncRemovedDiff): boolean {
  return Boolean(
    diff.completedMarkers?.length ||
      diff.completedSubItems?.length ||
      diff.completedVaults?.length ||
      diff.completedMeditationsPartner?.length ||
      diff.completedMissions?.length ||
      diff.completedVideoGames?.length ||
      diff.completedTrophies?.length ||
      diff.customPinIds?.length
  );
}

export function computeRemovedDiff(
  prev: AppState,
  next: AppState
): SyncRemovedDiff | undefined {
  const diff: SyncRemovedDiff = {};

  for (const field of TRUE_MAP_KEYS) {
    const removed: string[] = [];
    for (const key of Object.keys(prev[field])) {
      if (prev[field][key] && !next[field][key]) {
        removed.push(key);
      }
    }
    if (removed.length > 0) {
      diff[field] = removed;
    }
  }

  const nextPinIds = new Set(next.customPins.map((p) => p.id));
  const removedPins: string[] = [];
  for (const p of prev.customPins) {
    if (!nextPinIds.has(p.id)) {
      removedPins.push(p.id);
    }
  }
  if (removedPins.length > 0) {
    diff.customPinIds = removedPins;
  }

  return hasAnyRemoved(diff) ? diff : undefined;
}

function mergeRemovedDiffs(
  a: SyncRemovedDiff | undefined,
  b: SyncRemovedDiff | undefined
): SyncRemovedDiff | undefined {
  if (!a) return b;
  if (!b) return a;
  const out: SyncRemovedDiff = {};
  for (const field of [...TRUE_MAP_KEYS, 'customPinIds'] as const) {
    const left = a[field];
    const right = b[field];
    if (left?.length || right?.length) {
      out[field] = Array.from(new Set([...(left || []), ...(right || [])]));
    }
  }
  return hasAnyRemoved(out) ? out : undefined;
}

function pruneReaddedFromDiff(
  diff: SyncRemovedDiff | undefined,
  state: AppState
): SyncRemovedDiff | undefined {
  if (!diff) return undefined;
  const out: SyncRemovedDiff = {};
  for (const field of TRUE_MAP_KEYS) {
    const filtered = diff[field]?.filter((k) => !state[field][k]);
    if (filtered && filtered.length > 0) out[field] = filtered;
  }
  if (diff.customPinIds?.length) {
    const present = new Set(state.customPins.map((p) => p.id));
    const filtered = diff.customPinIds.filter((id) => !present.has(id));
    if (filtered.length > 0) out.customPinIds = filtered;
  }
  return hasAnyRemoved(out) ? out : undefined;
}

export function applyRemovedDiff(
  state: AppState,
  removed?: SyncRemovedDiff
): AppState {
  if (!removed || !hasAnyRemoved(removed)) return state;
  const next: AppState = {
    ...state,
    completedMarkers: { ...state.completedMarkers },
    completedSubItems: { ...state.completedSubItems },
    completedVaults: { ...state.completedVaults },
    completedMeditationsPartner: { ...state.completedMeditationsPartner },
    completedMissions: { ...state.completedMissions },
    completedVideoGames: { ...state.completedVideoGames },
    completedTrophies: { ...state.completedTrophies },
    customPins: state.customPins,
  };

  for (const field of TRUE_MAP_KEYS) {
    const keys = removed[field];
    if (!keys?.length) continue;
    const map = next[field] as Record<string, true>;
    for (const k of keys) {
      delete map[k];
    }
  }

  if (removed.customPinIds?.length) {
    const dropIds = new Set(removed.customPinIds);
    next.customPins = state.customPins.filter((p) => !dropIds.has(p.id));
  }

  return next;
}

function sanitizeRemovedDiff(raw: unknown): SyncRemovedDiff | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  const out: SyncRemovedDiff = {};
  const cleanStrList = (val: unknown): string[] | undefined => {
    if (!Array.isArray(val)) return undefined;
    const filtered = val.filter(
      (x): x is string => typeof x === 'string' && x.length > 0 && x.length < 300
    );
    return filtered.length > 0 ? filtered : undefined;
  };
  for (const field of TRUE_MAP_KEYS) {
    const list = cleanStrList(obj[field]);
    if (list) out[field] = list;
  }
  const pins = cleanStrList(obj.customPinIds);
  if (pins) out.customPinIds = pins;
  return hasAnyRemoved(out) ? out : undefined;
}

export async function encodeSnapshotUrl(state: AppState): Promise<string> {
  if (typeof CompressionStream !== 'function') {
    throw new Error(
      'Your browser does not support compressed sync links. Use JSON Backup instead.'
    );
  }
  const jsonBytes = textEncoder.encode(
    JSON.stringify({ v: 2, p: packCompactProgress(state) })
  );
  const compressed = await transformBytes(
    jsonBytes,
    new CompressionStream('gzip') as unknown as TransformStream<
      Uint8Array,
      Uint8Array
    >
  );
  const payload = bytesToBase64Url(compressed);
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';
  return `${base}#sync-snap=2.${payload}`;
}

export async function decodeSnapshotPayload(payload: string): Promise<AppState> {
  if (typeof DecompressionStream !== 'function') {
    throw new Error(
      'Your browser does not support compressed sync links. Use JSON Backup instead.'
    );
  }
  const clean = payload.replace(/\s+/g, '');
  try {
    if (clean.startsWith('2.')) {
      const compressed = base64UrlToBytes(clean.slice(2));
      const decompressed = await transformBytes(
        compressed,
        new DecompressionStream('gzip') as unknown as TransformStream<
          Uint8Array,
          Uint8Array
        >
      );
      const parsed = JSON.parse(textDecoder.decode(decompressed)) as {
        v?: number;
        p?: unknown;
      };
      if (parsed?.v !== 2 || !parsed.p) {
        throw new Error('Bad v2 snapshot');
      }
      return unpackCompactProgress(parsed.p);
    }

    // Backward-compatible v1 deflate-raw snapshot decoding
    const compressed = base64UrlToBytes(clean);
    const decompressed = await transformBytes(
      compressed,
      new DecompressionStream('deflate-raw') as unknown as TransformStream<
        Uint8Array,
        Uint8Array
      >
    );
    const jsonText = textDecoder.decode(decompressed);
    return parseBackupJson(jsonText).state;
  } catch {
    throw new Error(
      'Could not read snapshot sync link — it may have been cut off by a messaging app. Try QR Sync or JSON Backup instead.'
    );
  }
}

export interface P2PSyncSession {
  roomId: string;
  password: string;
  role: SyncRole;
  syncUrl: string;
  setHostSyncMode: (mode: P2PSyncMode) => void;
  pushLocalState: (nextState: AppState, prevState?: AppState) => void;
  leave: () => Promise<void>;
}

export interface CreateP2PSyncOptions {
  role: SyncRole;
  roomId: string;
  password: string;
  initialHostSyncMode?: P2PSyncMode;
  getState: () => AppState;
  onStatusChange: (status: SyncStatus, peerCount: number, error?: string) => void;
  onStateMerged: (
    nextState: AppState,
    reason: 'merge' | 'send' | 'pull' | 'live'
  ) => void;
}

export async function createP2PSyncSession(
  opts: CreateP2PSyncOptions
): Promise<P2PSyncSession> {
  const { role, roomId, password, getState, onStatusChange, onStateMerged } = opts;
  const syncUrl = buildP2PSyncUrl(roomId, password);
  let currentHostSyncMode: P2PSyncMode = opts.initialHostSyncMode ?? 'merge';
  let closed = false;
  let lastSyncedFp = progressFingerprint(getState());
  let pushTimer: ReturnType<typeof setTimeout> | null = null;
  let joinRetryTimer: ReturnType<typeof setInterval> | null = null;
  let relayTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingRemoved: SyncRemovedDiff | undefined;

  const clientId = randomToken(12);
  const connectedPeers = new Set<string>();
  const repliedHelloPeers = new Set<string>();
  const seenEventIds = new Set<string>();
  const openSockets = new Set<WebSocket>();
  const allSockets: WebSocket[] = [];
  const chunkBuffers = new Map<
    string,
    { parts: (string | undefined)[]; received: number; ts: number }
  >();
  let hasAnnouncedJoin = false;

  onStatusChange(role === 'host' ? 'waiting' : 'connecting', 0);

  const [{ schnorr }, cryptoInfo] = await Promise.all([
    import('@noble/secp256k1'),
    deriveRoomCrypto(roomId, password),
  ]);

  const { secretKey, publicKey } = schnorr.keygen();
  const pubkeyHex = bytesToHex(publicKey);
  const { topicHex, eventKind, aesKey } = cryptoInfo;
  const subId = `s_${randomToken(8)}`;

  const publishEncryptedContent = async (encrypted: string) => {
    if (closed || openSockets.size === 0) return;

    const sendRawEvent = async (content: string) => {
      if (closed || openSockets.size === 0) return;
      const created_at = Math.floor(Date.now() / 1000);
      const tags: string[][] = [['x', topicHex]];
      const raw = JSON.stringify([0, pubkeyHex, created_at, eventKind, tags, content]);
      const idBytes = new Uint8Array(
        await crypto.subtle.digest('SHA-256', textEncoder.encode(raw))
      );
      const id = bytesToHex(idBytes);
      const sig = bytesToHex(await schnorr.signAsync(idBytes, secretKey));
      const frame = JSON.stringify([
        'EVENT',
        { id, pubkey: pubkeyHex, created_at, kind: eventKind, tags, content, sig },
      ]);
      for (const ws of openSockets) {
        if (ws.readyState === WebSocket.OPEN) {
          try {
            ws.send(frame);
          } catch {
            // Ignore transient socket close
          }
        }
      }
    };

    if (encrypted.length <= CHUNK_CHAR_LIMIT) {
      await sendRawEvent(encrypted);
      return;
    }

    const msgId = randomToken(8);
    const total = Math.ceil(encrypted.length / CHUNK_CHAR_LIMIT);
    for (let i = 0; i < total; i++) {
      const slice = encrypted.slice(i * CHUNK_CHAR_LIMIT, (i + 1) * CHUNK_CHAR_LIMIT);
      await sendRawEvent(`c:${msgId}:${i}:${total}:${slice}`);
    }
  };

  const sendPacket = async (packet: SyncPacket) => {
    if (closed) return;
    try {
      const encrypted = await encryptMessage(aesKey, JSON.stringify(packet));
      await publishEncryptedContent(encrypted);
    } catch (err) {
      console.warn('Encrypted relay send failed:', err);
    }
  };

  const handlePacket = (packet: SyncPacket) => {
    if (closed || !packet || typeof packet !== 'object') return;
    if (packet.from === clientId) return;
    if (packet.target && packet.target !== clientId) return;

    if (packet.kind === 'bye') {
      if (connectedPeers.delete(packet.from)) {
        repliedHelloPeers.delete(packet.from);
        if (connectedPeers.size === 0) {
          onStatusChange(role === 'host' ? 'waiting' : 'connecting', 0);
        } else {
          onStatusChange('synced', connectedPeers.size);
        }
      }
      return;
    }

    if (packet.kind === 'join') {
      if (role === 'host') {
        connectedPeers.add(packet.from);
        onStatusChange('connected', connectedPeers.size);
        const current = getState();
        lastSyncedFp = progressFingerprint(current);
        void sendPacket({
          kind: 'hello',
          from: clientId,
          target: packet.from,
          role: 'host',
          syncMode: currentHostSyncMode,
          compact: packCompactProgress(current),
        });
      }
      return;
    }

    if (!packet.compact) return;

    let sanitized: AppState;
    try {
      sanitized = unpackCompactProgress(packet.compact);
    } catch {
      return;
    }

    const current = getState();

    if (packet.kind === 'hello') {
      connectedPeers.add(packet.from);
      if (joinRetryTimer !== null) {
        clearInterval(joinRetryTimer);
        joinRetryTimer = null;
      }

      if (role === 'host') {
        if (currentHostSyncMode === 'send') {
          lastSyncedFp = progressFingerprint(current);
          onStateMerged(current, 'send');
          onStatusChange('synced', connectedPeers.size);
          return;
        }
        if (currentHostSyncMode === 'pull') {
          const replaced: AppState = {
            ...sanitized,
            visibleCategories: current.visibleCategories,
            settings: current.settings,
          };
          lastSyncedFp = progressFingerprint(replaced);
          onStateMerged(replaced, 'pull');
          onStatusChange('synced', connectedPeers.size);
          return;
        }
        const merged = mergeAppStates(current, sanitized);
        const mergedFp = progressFingerprint(merged);
        const remoteFp = progressFingerprint(sanitized);
        lastSyncedFp = mergedFp;
        onStateMerged(mergedFp !== progressFingerprint(current) ? merged : current, 'merge');
        onStatusChange('synced', connectedPeers.size);
        if (mergedFp !== remoteFp) {
          void sendPacket({
            kind: 'update',
            from: clientId,
            target: packet.from,
            role: 'host',
            compact: packCompactProgress(merged),
          });
        }
        return;
      }

      // Guest handling Host's 'hello'
      let stateToReply = current;
      if (packet.syncMode === 'send') {
        const replaced: AppState = {
          ...sanitized,
          visibleCategories: current.visibleCategories,
          settings: current.settings,
        };
        lastSyncedFp = progressFingerprint(replaced);
        onStateMerged(replaced, 'send');
        stateToReply = replaced;
      } else if (packet.syncMode === 'pull') {
        lastSyncedFp = progressFingerprint(current);
        onStateMerged(current, 'pull');
        stateToReply = current;
      } else {
        const merged = mergeAppStates(current, sanitized);
        const mergedFp = progressFingerprint(merged);
        lastSyncedFp = mergedFp;
        onStateMerged(mergedFp !== progressFingerprint(current) ? merged : current, 'merge');
        stateToReply = merged;
      }
      onStatusChange('synced', connectedPeers.size);

      if (!repliedHelloPeers.has(packet.from)) {
        repliedHelloPeers.add(packet.from);
        void sendPacket({
          kind: 'hello',
          from: clientId,
          target: packet.from,
          role: 'guest',
          compact: packCompactProgress(stateToReply),
        });
      }
      return;
    }

    if (packet.kind === 'update') {
      connectedPeers.add(packet.from);
      const removed = sanitizeRemovedDiff(packet.removed);
      const merged = applyRemovedDiff(mergeAppStates(current, sanitized), removed);
      const mergedFp = progressFingerprint(merged);
      if (mergedFp !== progressFingerprint(current)) {
        lastSyncedFp = mergedFp;
        onStateMerged(merged, 'live');
      }
      onStatusChange('synced', connectedPeers.size);
    }
  };

  const handleEncryptedContent = async (rawContent: string) => {
    let fullEncrypted = rawContent;

    if (rawContent.startsWith('c:')) {
      const first = rawContent.indexOf(':', 2);
      const second = rawContent.indexOf(':', first + 1);
      const third = rawContent.indexOf(':', second + 1);
      if (first === -1 || second === -1 || third === -1) return;
      const msgId = rawContent.slice(2, first);
      const idx = Number(rawContent.slice(first + 1, second));
      const total = Number(rawContent.slice(second + 1, third));
      const slice = rawContent.slice(third + 1);
      if (
        !Number.isInteger(idx) ||
        !Number.isInteger(total) ||
        total < 2 ||
        total > 32 ||
        idx < 0 ||
        idx >= total
      ) {
        return;
      }

      const now = Date.now();
      for (const [k, buf] of chunkBuffers.entries()) {
        if (now - buf.ts > CHUNK_TTL_MS) chunkBuffers.delete(k);
      }

      let buf = chunkBuffers.get(msgId);
      if (!buf) {
        buf = { parts: new Array(total), received: 0, ts: now };
        chunkBuffers.set(msgId, buf);
      }
      if (buf.parts[idx] === undefined) {
        buf.parts[idx] = slice;
        buf.received += 1;
      }
      if (buf.received < total) return;
      chunkBuffers.delete(msgId);
      fullEncrypted = buf.parts.join('');
    }

    const jsonText = await decryptMessage(aesKey, fullEncrypted);
    if (!jsonText) return;
    try {
      const packet = JSON.parse(jsonText) as SyncPacket;
      handlePacket(packet);
    } catch {
      // Ignore malformed payload
    }
  };

  const startGuestJoinLoop = () => {
    if (closed || role !== 'guest' || hasAnnouncedJoin) return;
    hasAnnouncedJoin = true;
    void sendPacket({ kind: 'join', from: clientId });
    joinRetryTimer = setInterval(() => {
      if (closed || connectedPeers.size > 0) {
        if (joinRetryTimer !== null) {
          clearInterval(joinRetryTimer);
          joinRetryTimer = null;
        }
        return;
      }
      void sendPacket({ kind: 'join', from: clientId });
    }, GUEST_JOIN_RETRY_MS);
  };

  relayTimeoutTimer = setTimeout(() => {
    if (!closed && openSockets.size === 0 && connectedPeers.size === 0) {
      onStatusChange(
        'error',
        0,
        'Could not reach sync relays. Check your internet connection or use JSON Backup.'
      );
    }
  }, RELAY_CONNECT_TIMEOUT_MS);

  for (const url of SYNC_RELAYS) {
    if (closed) break;
    try {
      const ws = new WebSocket(url);
      allSockets.push(ws);

      ws.onopen = () => {
        if (closed) {
          try {
            ws.close();
          } catch {
            // ignore
          }
          return;
        }
        openSockets.add(ws);
        try {
          ws.send(JSON.stringify(['REQ', subId, { kinds: [eventKind], '#x': [topicHex] }]));
        } catch {
          // ignore
        }
      };

      ws.onmessage = (evt) => {
        if (closed) return;
        try {
          const msg = JSON.parse(String(evt.data));
          if (!Array.isArray(msg)) return;
          if (msg[0] === 'EOSE' && role === 'guest') {
            startGuestJoinLoop();
            return;
          }
          if (msg[0] === 'EVENT' && msg[2] && typeof msg[2] === 'object') {
            const ev = msg[2] as { id?: string; content?: string };
            if (!ev.id || typeof ev.content !== 'string') return;
            if (seenEventIds.has(ev.id)) return;
            seenEventIds.add(ev.id);
            void handleEncryptedContent(ev.content);
          }
        } catch {
          // Ignore invalid relay frames
        }
      };

      ws.onclose = () => {
        openSockets.delete(ws);
      };

      ws.onerror = () => {
        openSockets.delete(ws);
      };
    } catch {
      // Skip relay if browser refuses construction
    }
  }

  return {
    roomId,
    password,
    role,
    syncUrl,
    setHostSyncMode(mode: P2PSyncMode) {
      currentHostSyncMode = mode;
    },
    pushLocalState(nextState: AppState, prevState?: AppState) {
      if (closed || connectedPeers.size === 0) return;
      if (prevState) {
        const diff = computeRemovedDiff(prevState, nextState);
        pendingRemoved = pruneReaddedFromDiff(
          mergeRemovedDiffs(pendingRemoved, diff),
          nextState
        );
      }
      const nextFp = progressFingerprint(nextState);
      if (nextFp === lastSyncedFp) return;

      if (pushTimer !== null) {
        clearTimeout(pushTimer);
      }
      pushTimer = setTimeout(() => {
        pushTimer = null;
        if (closed || connectedPeers.size === 0) return;
        const latest = getState();
        const latestFp = progressFingerprint(latest);
        if (latestFp === lastSyncedFp) {
          pendingRemoved = undefined;
          return;
        }
        const removedToSend = pruneReaddedFromDiff(pendingRemoved, latest);
        pendingRemoved = undefined;
        lastSyncedFp = latestFp;
        const packet: SyncPacket = {
          kind: 'update',
          from: clientId,
          role,
          compact: packCompactProgress(latest),
          ...(removedToSend ? { removed: removedToSend } : {}),
        };
        void sendPacket(packet);
      }, 120);
    },
    async leave() {
      if (closed) return;
      if (connectedPeers.size > 0 && openSockets.size > 0) {
        try {
          await sendPacket({ kind: 'bye', from: clientId });
        } catch {
          // ignore
        }
      }
      closed = true;
      if (pushTimer !== null) {
        clearTimeout(pushTimer);
        pushTimer = null;
      }
      if (joinRetryTimer !== null) {
        clearInterval(joinRetryTimer);
        joinRetryTimer = null;
      }
      if (relayTimeoutTimer !== null) {
        clearTimeout(relayTimeoutTimer);
        relayTimeoutTimer = null;
      }
      pendingRemoved = undefined;
      connectedPeers.clear();
      repliedHelloPeers.clear();
      chunkBuffers.clear();
      for (const ws of allSockets) {
        try {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(['CLOSE', subId]));
          }
          ws.close();
        } catch {
          // ignore
        }
      }
      openSockets.clear();
    },
  };
}
