import type { ReactNode } from 'react';
import { X } from 'lucide-react';

export function CardActionBar({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      id="sidebar-action-bar"
      role="region"
      aria-label="Selected item actions"
      className="sticky bottom-0 z-10 -mx-3.5 mt-auto border-t border-[#ff3b9a]/45 bg-[#150e21]/95 px-3.5 py-2.5 shadow-[0_-10px_28px_rgba(0,0,0,0.7)] backdrop-blur-md"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[12px] font-bold leading-snug text-[#f3effa]">
            {title}
          </div>
          {subtitle && (
            <div className="truncate text-[10.5px] text-[#a89bc0]">
              {subtitle}
            </div>
          )}
        </div>
        <button
          type="button"
          id="action-bar-close-btn"
          onClick={onClose}
          aria-label="Clear selection"
          className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#3a2d4f] bg-[#251c36] text-[#a89bc0] transition-colors hover:border-[#ff3b9a] hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}
