import * as React from 'react';
import { cn } from '@/lib/utils';

function Textarea({ className, ...props }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex min-h-28 w-full resize-y rounded-xl border border-line-2 !bg-white px-3.5 py-3 !text-[0.95rem] leading-relaxed text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] outline-none transition-[border-color,box-shadow] placeholder:text-ink-3 focus-visible:!border-ember focus-visible:!shadow-[0_0_0_3px_rgba(228,87,46,0.18)] disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  );
}

export { Textarea };
