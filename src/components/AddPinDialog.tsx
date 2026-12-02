import { useState } from 'react';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

export function AddPinDialog({
  open,
  coords,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  coords: { x: number; y: number } | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (title: string, note: string) => void;
}) {
  const [title, setTitle] = useState('Map Note');
  const [note, setNote] = useState('');

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setTitle('Map Note');
          setNote('');
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-[min(92vw,400px)]">
        <DialogHeader>
          <DialogTitle>Add Personal Pin</DialogTitle>
          {coords && (
            <DialogDescription>
              Location: ({Math.round(coords.x)}, {Math.round(coords.y)})
            </DialogDescription>
          )}
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = title.trim();
            if (!trimmed) return;
            onSubmit(trimmed, note.trim());
            onOpenChange(false);
          }}
          className="space-y-3"
        >
          <div>
            <label
              htmlFor="pin-title-input"
              className="mb-1 block text-xs font-medium text-[#a89bc0]"
            >
              Pin Title
            </label>
            <input
              id="pin-title-input"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-8 w-full rounded-lg border border-[#3a2d4f] bg-[#110c19] px-2.5 text-xs text-[#f3effa] focus:border-[#ff3b9a] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="pin-note-input"
              className="mb-1 block text-xs font-medium text-[#a89bc0]"
            >
              Optional Note
            </label>
            <textarea
              id="pin-note-input"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Check back in Chapter 3..."
              className="w-full resize-y rounded-lg border border-[#3a2d4f] bg-[#110c19] p-2 text-xs text-[#f3effa] placeholder:text-[#6e5f8a] focus:border-[#ff3b9a] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Pin</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
