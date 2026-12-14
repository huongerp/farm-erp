import React from 'react';
import { cn } from '../../../../lib/utils';

const XepLoaiBadge: React.FC<{ loai: string }> = ({ loai }) => (
  <span
    className={cn(
      'inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 text-sm font-bold',
      loai === 'A' && 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
      loai === 'B' && 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
      loai === 'C' && 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
      loai === 'D' && 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
    )}
  >
    {loai}
  </span>
);

export default XepLoaiBadge;
