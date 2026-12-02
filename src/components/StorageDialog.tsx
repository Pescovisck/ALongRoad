import { useRef, useState } from 'react';
import {
  Copy,
  Download,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  computeProgress,
  serializeBackup,
  summarizeStateStorage,
} from '../state/store';
import type { AppState, LoadedMapData } from '../types';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

export function StorageDialog({
  open,
  onOpenChange,
  state,
  mapData,
  onImportJson,
  onResetProgress,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: AppState;
  mapData: LoadedMapData | null;
  onImportJson: (rawText: string, mode: 'replace' | 'merge') => string;
  onResetProgress: () => boolean;
}) {
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [pasteText, setPasteText] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error';
    msg: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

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

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setFeedback(null);
        onOpenChange(next);
      }}
    >
      <DialogContent aria-labelledby="storage-title">
        <DialogHeader>
          <DialogTitle id="storage-title">Save &amp; Restore Progress</DialogTitle>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <DialogDescription className="mt-0">
              Export your progress to back it up or move between browsers &amp;
              devices.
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
      </DialogContent>
    </Dialog>
  );
}
