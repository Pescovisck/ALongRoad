import { Copy, Flag, MapPinPlus, XCircle } from 'lucide-react';

export function MapContextMenu({
  point,
  hasCustomStart,
  onAddPin,
  onSetStart,
  onClearStart,
  onCopyCoords,
}: {
  point: {
    x: number;
    y: number;
    lng: number;
    lat: number;
    clientX: number;
    clientY: number;
  } | null;
  hasCustomStart: boolean;
  onAddPin: () => void;
  onSetStart: () => void;
  onClearStart: () => void;
  onCopyCoords: () => void;
}) {
  if (!point) return null;

  const left =
    typeof window !== 'undefined'
      ? Math.min(window.innerWidth - 210, point.clientX)
      : point.clientX;
  const top =
    typeof window !== 'undefined'
      ? Math.min(window.innerHeight - 160, point.clientY)
      : point.clientY;

  return (
    <div
      id="map-context-menu"
      style={{ left, top }}
      className="fixed z-50 flex min-w-[196px] flex-col rounded-xl border border-[#3a2d4f] bg-[#181124] p-1.5 shadow-2xl"
    >
      <button
        type="button"
        onClick={onAddPin}
        className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#f3effa] hover:bg-[#2a1f3d]"
      >
        <MapPinPlus className="h-3.5 w-3.5 text-[#ffb703]" />
        Add Personal Pin Here
      </button>
      <button
        type="button"
        onClick={onSetStart}
        className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#f3effa] hover:bg-[#2a1f3d]"
      >
        <Flag className="h-3.5 w-3.5 text-[#2ee59d]" />
        Set Route Start Here
      </button>
      {hasCustomStart && (
        <button
          type="button"
          onClick={onClearStart}
          className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#f3effa] hover:bg-[#2a1f3d]"
        >
          <XCircle className="h-3.5 w-3.5 text-[#ff5a6e]" />
          Clear Custom Route Start
        </button>
      )}
      <button
        type="button"
        onClick={onCopyCoords}
        className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#f3effa] hover:bg-[#2a1f3d]"
      >
        <Copy className="h-3.5 w-3.5 text-[#00d4ff]" />
        Copy Game Coords (X, Y)
      </button>
    </div>
  );
}
