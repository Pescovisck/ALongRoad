import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

export function AboutDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[min(92vw,640px)]">
        <DialogHeader>
          <DialogTitle>About A Long Road</DialogTitle>
        </DialogHeader>

        <div className="space-y-3 text-xs leading-relaxed text-[#d4cae6]">
          <p>
            <strong>A Long Road</strong> is a step-by-step{' '}
            <strong>Fastest Route to 100%</strong> planner built on top of a full
            interactive map of Leonida for <em>Grand Theft Auto VI</em>.
          </p>

          <div>
            <h3 className="mb-1 text-sm font-bold text-[#f3effa]">
              Data &amp; Credits
            </h3>
            <ul className="list-disc space-y-1 pl-4">
              <li>
                <strong>Map Imagery:</strong> Rockstar Games
              </li>
              <li>
                <strong>Marker &amp; Tile Datasets:</strong> Reused at runtime
                from{' '}
                <a
                  href="https://jeanropke.github.io/GTAVIMap/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#00d4ff] underline-offset-2 hover:underline"
                >
                  Jean Ropke&apos;s GTAVIMap
                </a>{' '}
                (reusing collected data per their stated data usage notice; this
                application&apos;s source code is written independently from
                scratch).
              </li>
              <li>
                <strong>100% Completion Requirements &amp; Weights:</strong>{' '}
                Based on{' '}
                <a
                  href="https://www.gtabase.com/articles/gta-6/gta-6-100-completion-guide-interactive-checklist"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#00d4ff] underline-offset-2 hover:underline"
                >
                  GTABase&apos;s GTA 6 100% Completion Guide &amp; Interactive
                  Checklist
                </a>
                .
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-1 text-sm font-bold text-[#f3effa]">
              Shortcuts &amp; Tips
            </h3>
            <ul className="list-disc space-y-1 pl-4">
              <li>
                Press <kbd className="rounded bg-[#221833] px-1.5 py-0.5 text-[11px] text-[#00d4ff]">Ctrl+K</kbd> (or <kbd className="rounded bg-[#221833] px-1.5 py-0.5 text-[11px] text-[#00d4ff]">⌘K</kbd>) to jump to any marker, ordered Easter egg, or route.
              </li>
              <li>
                Use <kbd className="rounded bg-[#221833] px-1.5 py-0.5 text-[11px]">Space</kbd> to mark the active stop complete &amp; advance, and <kbd className="rounded bg-[#221833] px-1.5 py-0.5 text-[11px]">←</kbd> / <kbd className="rounded bg-[#221833] px-1.5 py-0.5 text-[11px]">→</kbd> to step through stops.
              </li>
              <li>
                Right-click anywhere on the map to add personal notes or set a
                custom route starting point.
              </li>
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
