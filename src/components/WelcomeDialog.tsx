import {
  CheckSquare,
  Compass,
  Map as MapIcon,
  MapPin,
  Play,
  Sparkles,
} from 'lucide-react';
import type { SidebarTab } from '../types';
import { AppLogo } from './AppLogo';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

const FEATURE_CARDS: Array<{
  tab: SidebarTab;
  title: string;
  desc: string;
  accent: string;
  icon: typeof Compass;
}> = [
  {
    tab: 'route',
    title: 'Fastest 100% Route',
    desc: 'Follow an 8-phase roadmap that only visits what you need and skips the slowest grinds.',
    accent: 'text-[#ff3b9a] border-[#ff3b9a]/35 bg-[#ff3b9a]/10',
    icon: Compass,
  },
  {
    tab: 'secrets',
    title: 'Extras: Trophies & Secrets',
    desc: 'Track all 55 trophies with custom routes, ordered Easter eggs, and bonus collectibles.',
    accent: 'text-[#e879f9] border-[#a855f7]/35 bg-[#a855f7]/12',
    icon: Sparkles,
  },
  {
    tab: 'checklist',
    title: '100% Completion Checklist',
    desc: 'Track Story, Tasks, Exploration, and Discovery with auto-save and JSON backups.',
    accent: 'text-[#2ee59d] border-[#2ee59d]/35 bg-[#2ee59d]/10',
    icon: CheckSquare,
  },
  {
    tab: 'explore',
    title: 'Interactive Leonida Map',
    desc: 'Browse 188 map layers, 398 vehicle models, Day/Night map, personal pins, and Ctrl+K search.',
    accent: 'text-[#00d4ff] border-[#00d4ff]/35 bg-[#00d4ff]/10',
    icon: MapIcon,
  },
];

export function WelcomeDialog({
  open,
  hasData,
  onOpenChange,
  onChooseTab,
  onStartSampleSweep,
  onPickStartOnMap,
}: {
  open: boolean;
  hasData: boolean;
  onOpenChange: (open: boolean) => void;
  onChooseTab: (tab: SidebarTab) => void;
  onStartSampleSweep: () => void;
  onPickStartOnMap: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        id="welcome-dialog"
        className="w-[min(94vw,660px)] max-w-[min(94vw,660px)] p-4"
      >
        <DialogHeader className="mb-3 pr-8">
          <div className="flex items-center gap-3">
            <AppLogo className="h-10 w-10 shrink-0 drop-shadow-[0_2px_10px_rgba(255,59,154,0.35)]" />
            <div className="min-w-0">
              <DialogTitle className="text-lg font-bold text-[#f3effa]">
                Welcome to A Long Road
              </DialogTitle>
              <DialogDescription className="text-xs text-[#b8abd0]">
                Your GTA VI interactive map, 100% checklist, and fastest route
                planner.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-3.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {FEATURE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.tab}
                  type="button"
                  onClick={() => {
                    onChooseTab(card.tab);
                    onOpenChange(false);
                  }}
                  className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#36284c] bg-[#211732] p-3 text-left transition-colors hover:border-[#ff3b9a]/60 hover:bg-[#291d3d]"
                >
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${card.accent}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-bold text-[#f3effa]">
                      {card.title}
                    </span>
                    <span className="mt-0.5 block text-[11.5px] leading-relaxed text-[#a89bc0]">
                      {card.desc}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-[#00d4ff]/35 bg-[#00d4ff]/[0.07] p-3">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#5ce1ff]">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                Route From Where You Are
              </span>
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onPickStartOnMap();
                }}
                className="cursor-pointer text-[11px] font-semibold text-[#5ce1ff] hover:underline"
              >
                Set Start Now →
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#d6cde8]">
              <span className="rounded-md border border-[#3a2d4f] bg-[#181124] px-2 py-1">
                1. Start any route
              </span>
              <span className="text-[#a89bc0]">→</span>
              <span className="rounded-md border border-[#3a2d4f] bg-[#181124] px-2 py-1">
                2. Click <strong>Set Start</strong> (or right-click map)
              </span>
              <span className="text-[#a89bc0]">→</span>
              <span className="rounded-md border border-[#3a2d4f] bg-[#181124] px-2 py-1">
                3. Route updates instantly from your spot
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button
              size="sm"
              variant="secondary"
              disabled={!hasData}
              id="welcome-try-sweep-btn"
              onClick={() => {
                onOpenChange(false);
                onStartSampleSweep();
              }}
            >
              <Play className="h-3.5 w-3.5 fill-current text-[#00d4ff]" />
              Try Vice City Sweep
            </Button>
            <Button
              size="sm"
              id="welcome-get-started-btn"
              onClick={() => onOpenChange(false)}
            >
              Get Started
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
