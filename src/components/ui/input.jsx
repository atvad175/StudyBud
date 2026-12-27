import * as React from 'react';
import { cn } from '@/lib/utils';

function Input({ className, type = 'text', ...props }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'flex h-11 w-full rounded-xl border border-line-2 !bg-white px-3.5 py-2 !text-[0.92rem] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-3 focus-visible:!border-ember focus-visible:!shadow-[0_0_0_3px_rgba(228,87,46,0.18)] disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  );
}

export { Input };
