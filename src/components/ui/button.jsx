import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-ink [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-sm hover:bg-[#262A2F] active:bg-[#101214]',
        ember: 'bg-ember-ink text-white shadow-sm hover:bg-[#9C3418]',
        secondary: 'border border-line bg-paper-2 text-ink hover:bg-[#ECE7DC]',
        outline: 'border border-line-2 bg-white text-ink hover:border-[#C9C1B3] hover:bg-paper-2',
        ghost: 'text-ink-2 hover:bg-[#EFEBE2] hover:text-ink',
        link: 'text-ember-ink underline-offset-4 hover:underline',
        destructive: 'bg-destructive text-white hover:bg-[#8F2F1B]',
      },
      size: {
        default: 'h-10 px-4 py-2 has-[>svg]:px-3',
        sm: 'h-9 gap-1.5 rounded-lg px-3 text-[0.825rem]',
        lg: 'h-12 rounded-xl px-6 text-[0.95rem]',
        icon: 'size-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

function Button({ className, variant, size, asChild = false, ...props }) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button };
