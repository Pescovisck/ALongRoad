import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-all cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00d4ff] disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap',
  {
    variants: {
      variant: {
        default:
          'bg-[#ff3b9a] text-white hover:bg-[#ff5cab] shadow-[0_2px_12px_rgba(255,59,154,0.28)] border border-transparent',
        secondary:
          'bg-[#251c36] text-[#f3effa] border border-[#3a2d4f] hover:bg-[#312447] hover:border-[#5b487d]',
        outline:
          'bg-transparent text-[#f3effa] border border-[#3a2d4f] hover:bg-[#251c36] hover:border-[#5b487d]',
        ghost:
          'bg-transparent text-[#a89bc0] hover:text-[#f3effa] hover:bg-white/5 border border-transparent',
        cyan:
          'bg-[#00d4ff]/15 text-[#00d4ff] border border-[#00d4ff]/45 hover:bg-[#00d4ff]/25 hover:border-[#00d4ff]',
        destructive:
          'bg-[#ff5a6e]/15 text-[#ff98a5] border border-[#ff5a6e]/45 hover:bg-[#ff5a6e]/25',
      },
      size: {
        default: 'h-8 px-3 text-xs',
        sm: 'h-7 px-2.5 text-xs',
        xs: 'h-6 px-2 text-[11px]',
        icon: 'h-7 w-7 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
);
Button.displayName = 'Button';
