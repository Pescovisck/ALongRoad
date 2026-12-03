import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

export function LightboxDialog({
  open,
  url,
  caption,
  onOpenChange,
}: {
  open: boolean;
  url: string;
  caption: string;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94vh] w-[min(94vw,1160px)] max-w-none p-4">
        <DialogHeader className="mb-3 flex min-h-7 items-center pr-9">
          <DialogTitle className="truncate text-sm font-bold text-[#f3effa] sm:text-base">
            {caption || 'Location Preview'}
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-center">
          {url && (
            <img
              src={url}
              alt={caption}
              className="max-h-[80vh] w-full rounded-lg border border-[#36284c] bg-black/40 object-contain"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
