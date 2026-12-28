import { sfx } from '#/audio';
import { economyConfig } from '#/config';
import {
  type PadLoopMode,
  transitionPadLoopMode,
} from '../state-machine/pad-loop';

export type { PadLoopMode };

/**
 * Keeps the held-at-purchase pad loop in sync with the dwell/bank state and
 * returns the new mode. Extracted from the shell's per-tick handler so the
 * handler stays readable.
 */
export function syncPadLoop(
  currentMode: PadLoopMode,
  dwell: { elapsed: number } | null,
): PadLoopMode {
  const nextMode = getPadLoopMode(currentMode, dwell);
  if (nextMode === currentMode) {
    return currentMode;
  }

  if (currentMode !== 'none') {
    sfx.stopPadLoops();
  }
  if (nextMode === 'dwell' && dwell) {
    sfx.startPadDwell(
      Math.max(
        120,
        (economyConfig.purchaseBank.dwellSeconds - dwell.elapsed) * 1000,
      ),
    );
  }
  if (nextMode === 'bank') {
    sfx.startPadBank();
  }
  return nextMode;
}

function getPadLoopMode(
  currentMode: PadLoopMode,
  dwell: { elapsed: number } | null,
): PadLoopMode {
  // The mode machine only guards legal transitions; the elapsed-time
  // conditions pick the event for the current dwell.
  if (!dwell || dwell.elapsed <= 0.02) {
    return transitionPadLoopMode(currentMode, 'DWELL_CLEARED');
  }
  if (dwell.elapsed < economyConfig.purchaseBank.dwellSeconds) {
    return transitionPadLoopMode(currentMode, 'DWELL_STARTED');
  }
  return transitionPadLoopMode(currentMode, 'DWELL_COMPLETED');
}
