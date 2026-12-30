import {
  CheckSquare,
  Compass,
  Map as MapIcon,
  Sparkles,
} from 'lucide-react';
import { AppLogo } from './AppLogo';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

const FEATURE_OVERVIEW = [
  {
    title: 'Fastest 100% Route',
    desc: '8-phase roadmap that only visits what you need and skips the slowest grinds.',
    icon: Compass,
    color: 'text-[#ff3b9a]',
  },
  {
    title: 'Extras: Trophies & Secrets',
    desc: 'All 55 trophies with custom routes/filters, ordered Easter eggs, and bonus collectibles.',
    icon: Sparkles,
    color: 'text-[#e879f9]',
  },
  {
    title: 'Weight-Matched Checklist',
    desc: 'Story (50%), Tasks (27%), Exploration (20%), Discovery (3%) saved locally.',
    icon: CheckSquare,
    color: 'text-[#2ee59d]',
  },
  {
    title: 'Interactive Leonida Map',
    desc: 'Day/Night tiles, 200+ core layers, 398 vehicle models, and 2,000+ GTADB landmarks.',
    icon: MapIcon,
    color: 'text-[#00d4ff]',
  },
];

export function AboutDialog({
  open,
  onOpenChange,
  onReplayWelcome,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReplayWelcome?: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(94vw,660px)] max-w-[min(94vw,660px)]">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <AppLogo className="h-8 w-8 shrink-0" />
            <div>
              <DialogTitle>About A Long Road</DialogTitle>
              <DialogDescription>
                Interactive GTA VI map, 100% checklist &amp; fastest route
                companion.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-3.5 text-xs leading-relaxed text-[#d4cae6]">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {FEATURE_OVERVIEW.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-lg border border-[#36284c] bg-[#211732] p-2.5"
                >
                  <div className="mb-0.5 flex items-center gap-1.5 font-bold text-[#f3effa]">
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${item.color}`} />
                    <span>{item.title}</span>
                  </div>
                  <p className="text-[11px] leading-snug text-[#a89bc0]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="rounded-lg border border-[#36284c] bg-[#171122] p-2.5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#f3effa]">
                Controls &amp; Shortcuts
              </h3>
              {onReplayWelcome && (
                <Button
                  size="xs"
                  variant="secondary"
                  id="about-replay-welcome-btn"
                  onClick={() => {
                    onOpenChange(false);
                    onReplayWelcome();
                  }}
                >
                  Show Welcome Guide
                </Button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-1.5 text-[11.5px] sm:grid-cols-2">
              <div className="flex items-center justify-between gap-2 rounded bg-[#211732]/70 px-2 py-1">
                <span className="text-[#a89bc0]">Quick Search</span>
                <kbd className="font-mono text-[10.5px] text-[#00d4ff]">
                  Ctrl+K / ⌘K
                </kbd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded bg-[#211732]/70 px-2 py-1">
                <span className="text-[#a89bc0]">Complete &amp; Next Stop</span>
                <kbd className="font-mono text-[10.5px] text-[#ff8ac4]">
                  Space
                </kbd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded bg-[#211732]/70 px-2 py-1">
                <span className="text-[#a89bc0]">Step Prev / Next</span>
                <kbd className="font-mono text-[10.5px] text-[#f3effa]">
                  ← / →
                </kbd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded bg-[#211732]/70 px-2 py-1">
                <span className="text-[#a89bc0]">Route Start / Pin</span>
                <span className="font-semibold text-[#2ee59d]">
                  Set Start / Right-Click
                </span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-[#a89bc0]">
              Data &amp; Credits
            </h3>
            <ul className="list-disc space-y-1 pl-4 text-[11px] text-[#b8abd0]">
              <li>
                <strong>Map Imagery:</strong> Rockstar Games (
                <em>Grand Theft Auto VI</em>).
              </li>
              <li>
                <strong>Datasets &amp; Icons:</strong> Reused at runtime from{' '}
                <a
                  href="https://jeanropke.github.io/GTAVIMap/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#00d4ff] underline-offset-2 hover:underline"
                >
                  Jean Ropke&apos;s GTAVIMap
                </a>
                .
              </li>
              <li>
                <strong>Leonida Landmarks &amp; Photos:</strong>{' '}
                <a
                  href="https://map.gtadb.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#00d4ff] underline-offset-2 hover:underline"
                >
                  GTA VI Landmarks Data (gtadb.org)
                </a>
                , licensed under{' '}
                <a
                  href="https://creativecommons.org/licenses/by/4.0/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#00d4ff] underline-offset-2 hover:underline"
                >
                  CC BY 4.0
                </a>
                .
              </li>
              <li>
                <strong>100% Requirements &amp; Weights:</strong> Based on{' '}
                <a
                  href="https://www.gtabase.com/articles/gta-6/gta-6-100-completion-guide-interactive-checklist"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#00d4ff] underline-offset-2 hover:underline"
                >
                  GTABase&apos;s GTA 6 100% Completion Guide
                </a>
                .
              </li>
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
