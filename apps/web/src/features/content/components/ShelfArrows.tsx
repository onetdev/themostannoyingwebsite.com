'use client';

import { Icon } from '@maw/ui-lib';
import { cn } from 'cn';

export interface ShelfArrowsProps {
  canScrollBack: boolean;
  canScrollForward: boolean;
  onScroll: (direction: -1 | 1) => void;
  previousLabel: string;
  nextLabel: string;
}

const ARROW_CLASS =
  'absolute top-1/2 z-10 hidden size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border bg-background/90 text-foreground shadow-md backdrop-blur-sm transition-colors hover:bg-background sm:flex';

/**
 * Overlay paging arrows shared by the horizontal content shelves. Labels are
 * passed in so each shelf can keep its own translation namespace.
 */
export function ShelfArrows({
  canScrollBack,
  canScrollForward,
  onScroll,
  previousLabel,
  nextLabel,
}: ShelfArrowsProps) {
  return (
    <>
      {canScrollBack && (
        <button
          type="button"
          onClick={() => onScroll(-1)}
          className={cn(ARROW_CLASS, 'start-2')}
          aria-label={previousLabel}
        >
          <Icon
            icon="chevronLeft"
            className="size-4 rtl:rotate-180"
            aria-hidden
          />
        </button>
      )}
      {canScrollForward && (
        <button
          type="button"
          onClick={() => onScroll(1)}
          className={cn(ARROW_CLASS, 'end-2')}
          aria-label={nextLabel}
        >
          <Icon
            icon="chevronRight"
            className="size-4 rtl:rotate-180"
            aria-hidden
          />
        </button>
      )}
    </>
  );
}
