'use client';

import { useClockControls } from '#/stores/clock-controls';

/**
 * True while the game clock is frozen (manual pause or drawer auto-pause).
 * Used by drawer panels to mark live countdowns as paused instead of silently
 * showing a frozen number.
 */
export function useAutoPaused(): boolean {
  return useClockControls((clock) => clock.isPaused || clock.isAutoPaused);
}
