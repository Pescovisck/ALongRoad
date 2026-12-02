import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const badgeVariants = cva(
  'vice-badge inline-flex min-h-[22px] items-center justify-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold leading-[1.25] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-[#251c36] border-[#3a2d4f] text-[#a89bc0]',
        pink: 'bg-[#ff3b9a]/15 border-[#ff3b9a]/45 text-[#ff8ac4]',
        cyan: 'bg-[#00d4ff]/14 border-[#00d4ff]/40 text-[#5ce1ff]',
        purple: 'bg-[#a855f7]/16 border-[#a855f7]/45 text-[#e879f9]',
        gold: 'bg-[#ffd166]/14 border-[#ffd166]/40 text-[#ffd166]',
        success: 'bg-[#2ee59d]/14 border-[#2ee59d]/45 text-[#2ee59d]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

function flattenChildren(children: React.ReactNode): React.ReactNode[] {
  const result: React.ReactNode[] = [];
  React.Children.forEach(children, (child) => {
    if (child === null || child === undefined || typeof child === 'boolean') {
      return;
    }
    if (React.isValidElement<{ children?: React.ReactNode }>(child) && child.type === React.Fragment) {
      result.push(...flattenChildren(child.props.children));
      return;
    }
    result.push(child);
  });
  return result;
}

function isBadgeIconNode(node: React.ReactNode): boolean {
  return (
    React.isValidElement(node) &&
    (typeof node.type !== 'string' || node.type === 'svg' || node.type === 'img')
  );
}

function flushTextRun(
  run: React.ReactNode[],
  out: React.ReactNode[],
  keyPrefix: number
): void {
  const trimmed = [...run];
  while (trimmed.length > 0 && typeof trimmed[0] === 'string' && trimmed[0].trim() === '') {
    trimmed.shift();
  }
  while (
    trimmed.length > 0 &&
    typeof trimmed[trimmed.length - 1] === 'string' &&
    (trimmed[trimmed.length - 1] as string).trim() === ''
  ) {
    trimmed.pop();
  }
  if (trimmed.length === 0) return;

  if (typeof trimmed[0] === 'string') {
    trimmed[0] = trimmed[0].replace(/^\s+/, '');
  }
  if (typeof trimmed[trimmed.length - 1] === 'string') {
    trimmed[trimmed.length - 1] = (trimmed[trimmed.length - 1] as string).replace(/\s+$/, '');
  }

  out.push(
    <span key={`vt-${keyPrefix}`} className="vice-badge-text">
      {trimmed}
    </span>
  );
}

function formatBadgeChildren(children: React.ReactNode): React.ReactNode[] {
  const flat = flattenChildren(children);
  const out: React.ReactNode[] = [];
  let textRun: React.ReactNode[] = [];
  let keyIdx = 0;

  for (const node of flat) {
    if (isBadgeIconNode(node)) {
      if (textRun.length > 0) {
        flushTextRun(textRun, out, keyIdx++);
        textRun = [];
      }
      out.push(node);
    } else {
      textRun.push(node);
    }
  }

  if (textRun.length > 0) {
    flushTextRun(textRun, out, keyIdx);
  }

  return out;
}

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {formatBadgeChildren(children)}
    </span>
  );
}
