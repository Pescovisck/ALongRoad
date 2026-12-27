import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  HardDriveDownload,
  Link2,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unplug,
  Upload,
} from 'lucide-react';
import {
  computeProgress,
  serializeBackup,
  summarizeStateStorage,
} from '../state/store';
import {
  encodeSnapshotUrl,
  type P2PSyncMode,
  type SyncRole,
  type SyncStatus,
} from '../sync/p2pSync';
import type { AppState, LoadedMapData } from '../types';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Tabs, TabsList, TabsTrigger } from './ui/tabs';

export function StorageDialog({
  open,
  initialTab = 'sync',
  onOpenChange,
  state,
  mapData,
  onImportJson,
  onResetProgress,
  syncStatus,
  syncRole,
  syncMode,
  syncPeerCount,
  syncQrDataUrl,
  syncUrl,
  syncError,
  lastSyncedAt,
  onStartHostSync,
  onNewHostQr,
  onChangeSyncMode,
  onDisconnectSync,
}: {
  open: boolean;
  initialTab?: 'sync' | 'backup';
  onOpenChange: (open: boolean) => void;
  state: AppState;
  mapData: LoadedMapData | null;
  onImportJson: (rawText: string, mode: 'replace' | 'merge') => string;
  onResetProgress: () => boolean;
  syncStatus: SyncStatus;
  syncRole: SyncRole | null;
  syncMode: P2PSyncMode;
  syncPeerCount: number;
  syncQrDataUrl: string | null;
  syncUrl: string | null;
  syncError: string | null;
  lastSyncedAt: number | null;
  onStartHostSync: () => void;
  onNewHostQr: () => void;
  onChangeSyncMode: (mode: P2PSyncMode) => void;
  onDisconnectSync: () => void;
}) {
  const [activeTab, setActiveTab] = useState<'sync' | 'backup'>(initialTab);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [pasteText, setPasteText] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [snapshotBusy, setSnapshotBusy] = useState(false);
  const [slowConnectHint, setSlowConnectHint] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error';
    msg: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const autoStartedRef = useRef(false);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setFeedback(null);
      autoStartedRef.current = false;
    } else {
      autoStartedRef.current = false;
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (syncStatus !== 'connecting') {
      setSlowConnectHint(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setSlowConnectHint(true);
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [syncStatus]);

  // Auto-start host QR session once per dialog open when switching to/opening QR Sync tab while idle
  useEffect(() => {
    if (
      open &&
      activeTab === 'sync' &&
      syncStatus === 'idle' &&
      !syncRole &&
      !autoStartedRef.current
    ) {
      autoStartedRef.current = true;
      onStartHostSync();
    }
  }, [open, activeTab, syncStatus, syncRole, onStartHostSync]);

  const stats = summarizeStateStorage(state);
  const snap = computeProgress(state, mapData);
  const kb = (stats.bytes / 1024).toFixed(1);

  const handleDownload = () => {
    const json = serializeBackup(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `a-long-road-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ kind: 'success', msg: 'Downloaded backup .json file.' });
  };

  const handleCopy = async () => {
    const json = serializeBackup(state);
    try {
      await navigator.clipboard.writeText(json);
      setFeedback({ kind: 'success', msg: 'Copied backup JSON to clipboard.' });
    } catch {
      setPasteText(json);
      setFeedback({
        kind: 'success',
        msg: 'Backup JSON placed in box below — copy it manually.',
      });
    }
  };

  const handleCopySyncUrl = async () => {
    if (!syncUrl) return;
    try {
      await navigator.clipboard.writeText(syncUrl);
      setFeedback({
        kind: 'success',
        msg: 'Copied live P2P sync link to clipboard.',
      });
    } catch {
      setFeedback({
        kind: 'error',
        msg: 'Could not copy automatically — scan the QR code or allow clipboard access.',
      });
    }
  };

  const handleCopySnapshotLink = async () => {
    setSnapshotBusy(true);
    try {
      const url = await encodeSnapshotUrl(state);
      await navigator.clipboard.writeText(url);
      setFeedback({
        kind: 'success',
        msg: `Copied offline snapshot link (${(url.length / 1024).toFixed(1)} KB). Open it on another device to merge.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        msg:
          err instanceof Error
            ? err.message
            : 'Could not create offline snapshot link.',
      });
    } finally {
      setSnapshotBusy(false);
    }
  };

  const handleFile = async (file: File) => {
    try {
      const txt = await file.text();
      const summary = onImportJson(txt, importMode);
      setFeedback({ kind: 'success', msg: summary });
    } catch (err) {
      setFeedback({
        kind: 'error',
        msg:
          err instanceof Error ? err.message : 'Invalid backup JSON file.',
      });
    }
  };

  const handlePasteImport = () => {
    const raw = pasteText.trim();
    if (!raw) {
      setFeedback({
        kind: 'error',
        msg: 'Paste backup JSON in the box above first.',
      });
      return;
    }
    try {
      const summary = onImportJson(raw, importMode);
      setPasteText('');
      setFeedback({ kind: 'success', msg: summary });
    } catch (err) {
      setFeedback({
        kind: 'error',
        msg: err instanceof Error ? err.message : 'Invalid backup JSON.',
      });
    }
  };

  const handleReset = () => {
    if (onResetProgress()) {
      setFeedback({
        kind: 'success',
        msg: 'All progress has been reset to 0%.',
      });
    }
  };

  const statusPill = (() => {
    if (syncStatus === 'connected' || syncStatus === 'synced') {
      const n = Math.max(1, syncPeerCount);
      return {
        cls: 'border-[#2ee59d]/50 bg-[#2ee59d]/15 text-[#2ee59d]',
        dotCls: 'bg-[#2ee59d] animate-pulse',
        text: `Live Sync · ${n} device${n === 1 ? '' : 's'} connected`,
      };
    }
    if (syncStatus === 'waiting') {
      return {
        cls: 'border-[#00d4ff]/45 bg-[#00d4ff]/12 text-[#7cebff]',
        dotCls: 'bg-[#00d4ff] animate-pulse',
        text: 'Waiting for device to scan…',
      };
    }
    if (syncStatus === 'connecting' || syncStatus === 'starting') {
      return {
        cls: 'border-[#ffd166]/45 bg-[#ffd166]/12 text-[#ffd166]',
        dotCls: 'bg-[#ffd166] animate-pulse',
        text:
          syncStatus === 'starting'
            ? 'Starting secure room…'
            : 'Connecting to host device…',
      };
    }
    if (syncStatus === 'error') {
      return {
        cls: 'border-[#ff5a6e]/50 bg-[#ff5a6e]/15 text-[#ff98a5]',
        dotCls: 'bg-[#ff5a6e]',
        text: syncError || 'Connection error',
      };
    }
    return null;
  })();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-labelledby="storage-title">
        <DialogHeader>
          <DialogTitle id="storage-title">Sync &amp; Backup Progress</DialogTitle>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <DialogDescription className="mt-0">
              Scan a QR code to live-sync devices or export a local backup file.
            </DialogDescription>
            <span
              id="storage-size-pill"
              className="whitespace-nowrap text-[11px] font-semibold text-[#00d4ff]"
            >
              Storage: {kb} KB
            </span>
          </div>
        </DialogHeader>

        <div
          id="storage-stats"
          className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4"
        >
          <div className="rounded-lg border border-[#36284c] bg-[#221833] px-2 py-2 text-center">
            <span className="block text-sm font-extrabold text-[#00d4ff]">
              {snap.totalPercent.toFixed(1)}%
            </span>
            <span className="block text-[10.5px] text-[#a89bc0]">
              Completion
            </span>
          </div>
          <div className="rounded-lg border border-[#36284c] bg-[#221833] px-2 py-2 text-center">
            <span className="block text-sm font-extrabold text-[#00d4ff]">
              {stats.missionsCount}
            </span>
            <span className="block text-[10.5px] text-[#a89bc0]">Missions</span>
          </div>
          <div className="rounded-lg border border-[#36284c] bg-[#221833] px-2 py-2 text-center">
            <span className="block text-sm font-extrabold text-[#00d4ff]">
              {stats.markersCount}
            </span>
            <span className="block text-[10.5px] text-[#a89bc0]">Markers</span>
          </div>
          <div className="rounded-lg border border-[#36284c] bg-[#221833] px-2 py-2 text-center">
            <span className="block text-sm font-extrabold text-[#00d4ff]">
              {stats.pinsCount}
            </span>
            <span className="block text-[10.5px] text-[#a89bc0]">Pins</span>
          </div>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(v) => {
            setFeedback(null);
            setActiveTab(v as 'sync' | 'backup');
          }}
        >
          <TabsList className="mb-3 grid-cols-2">
            <TabsTrigger value="sync" className="flex items-center justify-center gap-1.5">
              <QrCode className="h-3.5 w-3.5" />
              QR Sync
            </TabsTrigger>
            <TabsTrigger value="backup" className="flex items-center justify-center gap-1.5">
              <HardDriveDownload className="h-3.5 w-3.5" />
              JSON Backup
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {feedback && (
          <div
            role="status"
            className={`mb-3 rounded-lg border px-3 py-2 text-xs font-semibold ${
              feedback.kind === 'success'
                ? 'border-[#2ee59d] bg-[#2ee59d]/15 text-[#2ee59d]'
                : 'border-[#ff5a6e] bg-[#ff5a6e]/15 text-[#ff98a5]'
            }`}
          >
            {feedback.msg}
          </div>
        )}

        {activeTab === 'sync' ? (
          <div className="space-y-3">
            <section className="rounded-xl border border-[#36284c] bg-[#221833] p-3.5">
              {statusPill && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusPill.cls}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${statusPill.dotCls}`} />
                    {statusPill.text}
                  </span>
                  {lastSyncedAt && (
                    <span className="text-[10.5px] text-[#a89bc0]">
                      Last sync: {new Date(lastSyncedAt).toLocaleTimeString()}
                    </span>
                  )}
                </div>
              )}

              {syncRole === 'host' && syncStatus !== 'error' ? (
                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="inline-flex h-[224px] w-[224px] items-center justify-center rounded-xl bg-white p-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
                    {syncQrDataUrl ? (
                      <img
                        src={syncQrDataUrl}
                        alt="Scan this QR code with your other device to sync progress"
                        className="h-full w-full rounded-md"
                      />
                    ) : (
                      <Loader2 className="h-7 w-7 animate-spin text-[#15101d]" />
                    )}
                  </div>

                  <p className="max-w-[360px] text-xs leading-relaxed text-[#c9bedc]">
                    Scan with your phone or tablet camera to pair. Progress merges
                    automatically and stays synced live while both tabs are open.
                  </p>

                  <div className="w-full max-w-[380px] space-y-1.5 rounded-lg border border-[#36284c] bg-[#161022] px-3 py-2">
                    <div
                      className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs"
                      role="radiogroup"
                      aria-label="QR sync mode"
                    >
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="radio"
                          name="p2p-sync-mode"
                          value="merge"
                          checked={syncMode === 'merge'}
                          onChange={() => onChangeSyncMode('merge')}
                          className="accent-[#ff3b9a]"
                        />
                        <span>
                          <strong>Merge both</strong>
                        </span>
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="radio"
                          name="p2p-sync-mode"
                          value="send"
                          checked={syncMode === 'send'}
                          onChange={() => onChangeSyncMode('send')}
                          className="accent-[#ff3b9a]"
                        />
                        <span>
                          <strong>Send</strong>
                        </span>
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="radio"
                          name="p2p-sync-mode"
                          value="pull"
                          checked={syncMode === 'pull'}
                          onChange={() => onChangeSyncMode('pull')}
                          className="accent-[#ff3b9a]"
                        />
                        <span>
                          <strong>Pull</strong>
                        </span>
                      </label>
                    </div>
                    <p className="text-[11px] text-[#a89bc0]">
                      {syncMode === 'merge'
                        ? 'Both devices combine their progress — nothing is lost.'
                        : syncMode === 'send'
                          ? "The other device will receive this device's data (replacing its current progress)."
                          : "This device will receive the other device's data (replacing this device's current progress)."}
                    </p>
                  </div>

                  <div className="flex flex-wrap justify-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!syncUrl}
                      onClick={handleCopySyncUrl}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy Sync Link
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={onNewHostQr}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      New QR
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        autoStartedRef.current = true;
                        onDisconnectSync();
                      }}
                    >
                      <Unplug className="h-3.5 w-3.5" />
                      Disconnect
                    </Button>
                  </div>

                  {syncPeerCount > 0 && (
                    <p className="text-[11px] font-medium text-[#2ee59d]">
                      Live sync stays active in the background — you can close
                      this dialog and keep playing.
                    </p>
                  )}
                </div>
              ) : syncRole === 'guest' && syncStatus !== 'error' ? (
                <div className="flex flex-col items-center gap-3 py-5 text-center">
                  {syncStatus === 'connected' || syncStatus === 'synced' ? (
                    <>
                      <CheckCircle2 className="h-10 w-10 text-[#2ee59d]" />
                      <div>
                        <h3 className="text-sm font-bold text-[#f3effa]">
                          Connected &amp; Synced!
                        </h3>
                        <p className="mt-1 max-w-[340px] text-xs leading-relaxed text-[#b9add0]">
                          You can close this dialog — live sync stays active while
                          both devices are open.
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <Loader2 className="h-9 w-9 animate-spin text-[#00d4ff]" />
                      <div>
                        <h3 className="text-sm font-bold text-[#f3effa]">
                          Connecting to host device…
                        </h3>
                        <p className="mt-1 max-w-[340px] text-xs text-[#b9add0]">
                          Establishing an encrypted peer-to-peer WebRTC link. Keep
                          both tabs open for a moment.
                        </p>
                        {slowConnectHint && (
                          <p className="mt-2 max-w-[350px] rounded-md border border-[#ffd166]/40 bg-[#ffd166]/10 px-2.5 py-1.5 text-[11px] font-medium text-[#ffd166]">
                            Still connecting… Make sure the host QR tab is still
                            open, or use Offline Snapshot Link below if this
                            network blocks WebRTC.
                          </p>
                        )}
                      </div>
                    </>
                  )}
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      autoStartedRef.current = true;
                      onDisconnectSync();
                    }}
                  >
                    <Unplug className="h-3.5 w-3.5" />
                    Disconnect
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 py-4 text-center">
                  <QrCode className="h-9 w-9 text-[#00d4ff]" />
                  <p className="max-w-[340px] text-xs leading-relaxed text-[#c9bedc]">
                    Generate a temporary encrypted QR code to pair this device
                    with your phone, tablet, or another browser.
                  </p>
                  {syncStatus === 'error' && syncError && (
                    <p className="max-w-[360px] text-xs font-medium text-[#ff98a5]">
                      {syncError}
                    </p>
                  )}
                  <Button
                    id="storage-generate-qr-btn"
                    onClick={onStartHostSync}
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    Generate Sync QR Code
                  </Button>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[#36284c] bg-[#1a1328] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs font-bold text-[#f3effa]">
                    Offline Snapshot Link
                  </h4>
                  <p className="mt-0.5 text-[11px] text-[#a89bc0]">
                    Fallback for restricted Wi-Fi or one-way transfer without
                    keeping both devices open.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={snapshotBusy}
                  onClick={handleCopySnapshotLink}
                >
                  {snapshotBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5 text-[#00d4ff]" />
                  )}
                  Copy Offline Sync Link
                </Button>
              </div>
              <p className="mt-2.5 flex items-center gap-1.5 border-t border-white/[0.06] pt-2 text-[10.5px] text-[#9b8db4]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#2ee59d]" />
                End-to-end encrypted peer-to-peer (WebRTC). No account or server
                stores your progress.
              </p>
            </section>
          </div>
        ) : (
          <>
            <section className="mb-3 rounded-xl border border-[#36284c] bg-[#221833] p-3">
              <h3 className="mb-2 text-[13px] font-bold text-[#f3effa]">
                Export Backup
              </h3>
              <div className="flex flex-wrap gap-2">
                <Button
                  id="storage-download-btn"
                  onClick={handleDownload}
                  className="flex-1 sm:flex-initial"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download .json File
                </Button>
                <Button
                  id="storage-copy-btn"
                  variant="secondary"
                  onClick={handleCopy}
                  className="flex-1 sm:flex-initial"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy Backup JSON
                </Button>
              </div>
            </section>

            <section className="mb-3 rounded-xl border border-[#36284c] bg-[#221833] p-3">
              <h3 className="mb-2 text-[13px] font-bold text-[#f3effa]">
                Import Backup
              </h3>
              <div
                className="mb-2.5 flex flex-wrap gap-4 text-xs"
                role="radiogroup"
                aria-label="Import mode"
              >
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="storage-import-mode"
                    value="replace"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                    className="accent-[#ff3b9a]"
                  />
                  <span>
                    <strong>Replace</strong> existing progress
                  </span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="storage-import-mode"
                    value="merge"
                    checked={importMode === 'merge'}
                    onChange={() => setImportMode('merge')}
                    className="accent-[#ff3b9a]"
                  />
                  <span>
                    <strong>Merge</strong> with existing progress
                  </span>
                </label>
              </div>

              <label
                id="storage-dropzone"
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={async (e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const file = e.dataTransfer?.files?.[0];
                  if (file) await handleFile(file);
                }}
                className={`mb-2.5 flex cursor-pointer items-center justify-center rounded-lg border-[1.5px] border-dashed px-3 py-3.5 text-center text-xs transition-colors ${
                  dragOver
                    ? 'border-[#00d4ff] bg-[#00d4ff]/10 text-[#f3effa]'
                    : 'border-[#5b487d] bg-[#161022] text-[#a89bc0] hover:border-[#00d4ff] hover:text-[#f3effa]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="storage-file-input"
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) await handleFile(file);
                  }}
                />
                <span>
                  Drop a <code>.json</code> backup file here or{' '}
                  <strong className="text-[#00d4ff]">click to browse</strong>
                </span>
              </label>

              <label
                htmlFor="storage-paste-input"
                className="mb-1 block text-[11.5px] text-[#a89bc0]"
              >
                Or paste backup JSON:
              </label>
              <textarea
                id="storage-paste-input"
                rows={4}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder='{"format":"gtavi-100-backup","version":1,...}'
                className="mb-2 w-full resize-y rounded-lg border border-[#3a2d4f] bg-[#110c19] p-2 font-mono text-[11.5px] text-[#f3effa] placeholder:text-[#6e5f8a] focus:border-[#ff3b9a] focus:outline-none"
              />
              <Button
                id="storage-paste-import-btn"
                variant="secondary"
                onClick={handlePasteImport}
              >
                <Upload className="h-3.5 w-3.5 text-[#00d4ff]" />
                Import Pasted JSON
              </Button>
            </section>

            <div className="flex items-center justify-start pt-1">
              <Button
                size="sm"
                variant="destructive"
                id="storage-reset-btn"
                onClick={handleReset}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Reset All Progress
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
