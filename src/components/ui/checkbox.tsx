import * as React from 'react';
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { Check, Minus } from 'lucide-react';
import { cn } from '../../lib/utils';

export const Checkbox = React.forwardRef<
  React.ComponentRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      'peer inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded border border-[#524070] bg-[#120d1b] text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00d4ff] data-[state=checked]:border-[#ff3b9a] data-[state=checked]:bg-[#ff3b9a] data-[state=indeterminate]:border-[#00d4ff] data-[state=indeterminate]:bg-[#00d4ff]/20 data-[state=indeterminate]:text-[#5ce1ff]',
      className
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator className="flex items-center justify-center">
      {props.checked === 'indeterminate' ? (
        <Minus className="h-3 w-3 stroke-[3]" />
      ) : (
        <Check className="h-3 w-3 stroke-[3]" />
      )}
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));
Checkbox.displayName = CheckboxPrimitive.Root.displayName;
