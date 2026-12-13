'use client';

import { useEffect, useRef, useState } from 'react';

export interface ShelfScrollMetrics {
  scrollWidth: number;
  clientWidth: number;
  scrollLeft: number;
}

/**
 * Whether a shelf can still move in either direction. Positions use the
 * absolute value so RTL shelves (negative `scrollLeft`) behave the same.
 */
export function getShelfScrollState({
  scrollWidth,
  clientWidth,
  scrollLeft,
}: ShelfScrollMetrics): { canScrollBack: boolean; canScrollForward: boolean } {
  const maxScroll = scrollWidth - clientWidth;
  const position = Math.abs(scrollLeft);

  return {
    canScrollBack: position > 1,
    canScrollForward: position < maxScroll - 1,
  };
}

/**
 * Tracks a horizontally scrollable shelf and exposes a page-sized scroll
 * helper. Shared by the article and shorts carousels so their arrow behaviour
 * cannot drift apart.
 */
export function useShelfScroll() {
  const trackRef = useRef<HTMLUListElement>(null);
  const [canScrollBack, setCanScrollBack] = useState(false);
  const [canScrollForward, setCanScrollForward] = useState(false);

  useEffect(() => {
    const track = trackRef.current;

    if (!track) {
      return;
    }

    const updateScrollState = () => {
      const state = getShelfScrollState(track);
      setCanScrollBack(state.canScrollBack);
      setCanScrollForward(state.canScrollForward);
    };

    updateScrollState();
    track.addEventListener('scroll', updateScrollState, { passive: true });

    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(updateScrollState);
    observer?.observe(track);

    return () => {
      track.removeEventListener('scroll', updateScrollState);
      observer?.disconnect();
    };
  }, []);

  const scroll = (direction: -1 | 1) => {
    const track = trackRef.current;

    if (!track) {
      return;
    }

    const isRtl = getComputedStyle(track).direction === 'rtl';
    const amount = track.clientWidth * 0.8 * (isRtl ? -1 : 1);
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)')
      .matches
      ? 'auto'
      : 'smooth';

    track.scrollBy({ left: direction * amount, behavior });
  };

  return { trackRef, canScrollBack, canScrollForward, scroll };
}
