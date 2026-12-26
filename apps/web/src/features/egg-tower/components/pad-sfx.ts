import { sfx } from '../audio';
import { PURCHASE_DWELL_SECONDS } from '../game';

export type PadLoopMode = 'none' | 'dwell' | 'bank';

/**
 * Keeps the held-at-purchase pad loop in sync with the dwell/bank state and
 * returns the new mode. Extracted from the shell's per-tick handler so the
 * handler stays readable.
 */
export function syncPadLoop(
  currentMode: PadLoopMode,
  dwell: { elapsed: number } | null,
): PadLoopMode {
  if (!dwell || dwell.elapsed <= 0.02) {
    if (currentMode !== 'none') {
      sfx.stopPadLoops();
    }
    return 'none';
  }
  if (dwell.elapsed < PURCHASE_DWELL_SECONDS) {
    if (currentMode !== 'dwell') {
      sfx.stopPadLoops();
      sfx.startPadDwell(
        Math.max(120, (PURCHASE_DWELL_SECONDS - dwell.elapsed) * 1000),
      );
    }
    return 'dwell';
  }
  if (currentMode !== 'bank') {
    sfx.stopPadLoops();
    sfx.startPadBank();
  }
  return 'bank';
}
