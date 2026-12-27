import {
  mergeAppStates,
  parseBackupJson,
  sanitizeAppState,
  serializeBackup,
} from '../state/store';
import type { AppState } from '../types';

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
  customPinIds?: string[];
}

interface SyncPacket {
  kind: 'hello' | 'update';
  role: SyncRole;
  syncMode?: P2PSyncMode;
  state: AppState;
  removed?: SyncRemovedDiff;
}

const APP_ID = 'a-long-road-gtavi-sync-v1';
const URL_SAFE_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const SNAP_RE = /^[A-Za-z0-9_-]{16,120000}$/;

const activeRooms = new Map<string, () => Promise<void>>();
const activeRoomTeardowns = new Map<string, Promise<void>>();

const TRUE_MAP_KEYS = [
  'completedMarkers',
  'completedSubItems',
  'completedVaults',
  'completedMeditationsPartner',
  'completedMissions',
  'completedVideoGames',
] as const;

function randomToken(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += URL_SAFE_ALPHABET[bytes[i] & 63];
  }
  return out;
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
  const base = `${window.location.origin}${window.location.pathname}`;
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
    const value = trimmed.slice('sync-p2p='.length);
    const dotIdx = value.indexOf('.');
    if (dotIdx <= 0) return null;
    const roomId = value.slice(0, dotIdx);
    const password = value.slice(dotIdx + 1);
    if (!ID_RE.test(roomId) || !ID_RE.test(password)) return null;
    return { kind: 'p2p', roomId, password };
  }

  if (trimmed.startsWith('sync-snap=')) {
    const payload = trimmed.slice('sync-snap='.length);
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
 * and category visibility filters) to prevent echo loops during live P2P sync.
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
      diff.customPinIds?.length
  );
}

/**
 * Computes keys removed between `prev` and `next` so live unchecking propagates
 * cleanly across actively connected devices.
 */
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

/**
 * Applies a live removal diff onto a merged state so unchecked items stay unchecked.
 */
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

async function readAllBytes(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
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
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

export async function encodeSnapshotUrl(state: AppState): Promise<string> {
  if (typeof CompressionStream !== 'function') {
    throw new Error(
      'Your browser does not support compressed sync links. Use JSON Backup instead.'
    );
  }
  const jsonBytes = new TextEncoder().encode(serializeBackup(state));
  const stream = new Blob([jsonBytes])
    .stream()
    .pipeThrough(new CompressionStream('deflate-raw'));
  const compressed = await readAllBytes(stream);
  const payload = bytesToBase64Url(compressed);
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#sync-snap=${payload}`;
}

export async function decodeSnapshotPayload(payload: string): Promise<AppState> {
  if (typeof DecompressionStream !== 'function') {
    throw new Error(
      'Your browser does not support compressed sync links. Use JSON Backup instead.'
    );
  }
  try {
    const compressed = base64UrlToBytes(payload);
    const stream = new Blob([compressed])
      .stream()
      .pipeThrough(new DecompressionStream('deflate-raw'));
    const decompressed = await readAllBytes(stream);
    const jsonText = new TextDecoder().decode(decompressed);
    return parseBackupJson(jsonText).state;
  } catch {
    throw new Error('Could not read snapshot sync link — it may be incomplete or corrupted.');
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

export async function createP2PSyncSession(
  opts: CreateP2PSyncOptions
): Promise<P2PSyncSession> {
  const { role, roomId, password, getState, onStatusChange, onStateMerged } = opts;
  const syncUrl = buildP2PSyncUrl(roomId, password);
  let currentHostSyncMode: P2PSyncMode = opts.initialHostSyncMode ?? 'merge';
  let closed = false;
  let lastSyncedFp = progressFingerprint(getState());
  let pushTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingRemoved: SyncRemovedDiff | undefined;
  const connectedPeers = new Set<string>();

  onStatusChange(role === 'host' ? 'waiting' : 'connecting', 0);

  const { joinRoom } = await import('trystero');

  // Prevent Trystero duplicate-room errors during React StrictMode remounts or rapid reconnects
  while (activeRooms.has(roomId) || activeRoomTeardowns.has(roomId)) {
    const existingLeave = activeRooms.get(roomId);
    if (existingLeave) {
      await existingLeave();
    }
    const pendingTeardown = activeRoomTeardowns.get(roomId);
    if (pendingTeardown) {
      await pendingTeardown;
    }
  }

  const room = joinRoom(
    {
      appId: APP_ID,
      password,
      relayConfig: { redundancy: 7 },
    },
    roomId
  );

  room.ready.catch((err) => {
    if (closed) return;
    if (connectedPeers.size === 0) {
      onStatusChange(
        'error',
        0,
        err instanceof Error
          ? err.message
          : 'Could not initialize WebRTC sync room. Try Offline Snapshot Link.'
      );
    }
  });

  // Use loose generic for strict JsonSerializable compatibility across optional keys
  const stateAction = room.makeAction('state');

  const unsubError = room.onError((err) => {
    if (closed) return;
    if (err.code === 'decrypt-failed') {
      onStatusChange(
        'error',
        connectedPeers.size,
        'Encryption key mismatch — scan a fresh QR code.'
      );
    } else if (err.code === 'relay-failed' && connectedPeers.size === 0) {
      onStatusChange(
        'error',
        0,
        'Could not reach WebRTC signaling relays. Try again or use Offline Snapshot Link.'
      );
    } else if (err.code === 'peer-connect-failed' && connectedPeers.size === 0) {
      onStatusChange(
        'error',
        0,
        'Direct peer connection was blocked by this network. Try Offline Snapshot Link.'
      );
    }
  });

  const sendPacket = async (packet: SyncPacket, target?: string) => {
    if (closed) return;
    try {
      const payload = JSON.parse(JSON.stringify(packet));
      await stateAction.send(payload, target ? { target } : undefined);
    } catch (err) {
      console.warn('P2P sync send failed:', err);
    }
  };

  const unsubMessage = stateAction.onMessage((raw, { peerId }) => {
    if (closed || typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      return;
    }
    const packet = raw as Partial<SyncPacket>;
    if (packet.kind !== 'hello' && packet.kind !== 'update') return;

    let sanitized: AppState;
    try {
      sanitized = sanitizeAppState(packet.state);
    } catch {
      return;
    }

    const current = getState();

    if (packet.kind === 'hello') {
      // Host in 'send' mode wins outright; already sent its state on peer join
      if (role === 'host' && currentHostSyncMode === 'send') {
        lastSyncedFp = progressFingerprint(current);
        onStateMerged(current, 'send');
        onStatusChange('synced', Math.max(1, connectedPeers.size));
        return;
      }

      if (role === 'guest' && packet.syncMode === 'send') {
        const replaced: AppState = {
          ...sanitized,
          // Keep guest's local UI preferences (map style, vehicle mode, sidebar toggles)
          visibleCategories: current.visibleCategories,
          settings: current.settings,
        };
        lastSyncedFp = progressFingerprint(replaced);
        onStateMerged(replaced, 'send');
        onStatusChange('synced', Math.max(1, connectedPeers.size));
        return;
      }

      // Host in 'pull' mode accepts guest's progress verbatim (preserving host's UI prefs)
      if (role === 'host' && currentHostSyncMode === 'pull') {
        const replaced: AppState = {
          ...sanitized,
          visibleCategories: current.visibleCategories,
          settings: current.settings,
        };
        lastSyncedFp = progressFingerprint(replaced);
        onStateMerged(replaced, 'pull');
        onStatusChange('synced', Math.max(1, connectedPeers.size));
        return;
      }

      // Guest when host is in 'pull' mode keeps its own progress verbatim
      if (role === 'guest' && packet.syncMode === 'pull') {
        lastSyncedFp = progressFingerprint(current);
        onStateMerged(current, 'pull');
        onStatusChange('synced', Math.max(1, connectedPeers.size));
        return;
      }

      const merged = mergeAppStates(current, sanitized);
      const mergedFp = progressFingerprint(merged);
      const remoteFp = progressFingerprint(sanitized);
      lastSyncedFp = mergedFp;

      if (mergedFp !== progressFingerprint(current)) {
        onStateMerged(merged, 'merge');
      } else {
        onStateMerged(current, 'merge');
      }
      onStatusChange('synced', Math.max(1, connectedPeers.size));

      // Send merged state back once if peer is missing anything we had
      if (mergedFp !== remoteFp) {
        void sendPacket(
          {
            kind: 'update',
            role,
            state: merged,
          },
          peerId
        );
      }
      return;
    }

    // Live 'update' packet
    const removed = sanitizeRemovedDiff(packet.removed);
    const merged = applyRemovedDiff(mergeAppStates(current, sanitized), removed);
    const mergedFp = progressFingerprint(merged);
    if (mergedFp !== progressFingerprint(current)) {
      lastSyncedFp = mergedFp;
      onStateMerged(merged, 'live');
    }
    onStatusChange('synced', Math.max(1, connectedPeers.size));
  });

  const unsubJoin = room.onPeerJoin(({ peerId }) => {
    if (closed) return;
    connectedPeers.add(peerId);
    onStatusChange('connected', connectedPeers.size);
    const current = getState();
    lastSyncedFp = progressFingerprint(current);
    void sendPacket(
      {
        kind: 'hello',
        role,
        syncMode: role === 'host' ? currentHostSyncMode : 'merge',
        state: current,
      },
      peerId
    );
  });

  const unsubLeave = room.onPeerLeave(({ peerId }) => {
    if (closed) return;
    connectedPeers.delete(peerId);
    if (connectedPeers.size === 0) {
      onStatusChange(role === 'host' ? 'waiting' : 'connecting', 0);
    } else {
      onStatusChange('synced', connectedPeers.size);
    }
  });

  // Sync any peers that may have already been populated synchronously
  for (const pid of Object.keys(room.getPeers())) {
    connectedPeers.add(pid);
  }

  let leavePromise: Promise<void> | null = null;
  const doLeave = async () => {
    if (closed) return leavePromise ?? undefined;
    closed = true;
    if (pushTimer !== null) {
      clearTimeout(pushTimer);
      pushTimer = null;
    }
    pendingRemoved = undefined;
    connectedPeers.clear();
    unsubError();
    unsubMessage();
    unsubJoin();
    unsubLeave();
    if (activeRooms.get(roomId) === doLeave) {
      activeRooms.delete(roomId);
    }
    leavePromise = (async () => {
      try {
        await room.leave();
      } catch {
        // Ignore cleanup errors during rapid teardown
      }
    })();
    activeRoomTeardowns.set(roomId, leavePromise);
    try {
      await leavePromise;
    } finally {
      if (activeRoomTeardowns.get(roomId) === leavePromise) {
        activeRoomTeardowns.delete(roomId);
      }
    }
  };

  activeRooms.set(roomId, doLeave);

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
          role,
          state: latest,
          ...(removedToSend ? { removed: removedToSend } : {}),
        };
        void sendPacket(packet);
      }, 120);
    },
    leave: doLeave,
  };
}
