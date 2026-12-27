import * as React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center justify-center gap-1 rounded-full border px-2.5 py-0.5 text-[0.75rem] font-medium leading-5 whitespace-nowrap transition-colors [&>svg]:size-3.5 [&>svg]:pointer-events-none',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-ink text-paper',
        ember: 'border-ember-line bg-ember-wash text-ember-ink',
        cobalt: 'border-cobalt-line bg-cobalt-wash text-cobalt-ink',
        success: 'border-[#C7DAE0] bg-[#E5EEF1] text-[#2F5566]',
        muted: 'border-line bg-paper-2 text-ink-2',
        outline: 'border-line-2 bg-white text-ink-2',
      },
    },
    defaultVariants: {
      variant: 'muted',
    },
  }
);

function Badge({ className, variant, ...props }) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge };
