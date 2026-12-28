/**
 * Explicit phase machine for the held-at-purchase pad loop.
 *
 * `none` -> `dwell` (while the payer is funding) -> `bank` (once the dwell
 * completes) -> `none` (when the dwell clears).
 */
export type PadLoopMode = 'none' | 'dwell' | 'bank';

export type PadLoopEvent =
  'DWELL_STARTED' | 'DWELL_COMPLETED' | 'DWELL_CLEARED';

export function transitionPadLoopMode(
  mode: PadLoopMode,
  event: PadLoopEvent,
): PadLoopMode {
  switch (event) {
    case 'DWELL_STARTED':
      return mode === 'bank' ? mode : 'dwell';
    case 'DWELL_COMPLETED':
      return mode === 'none' ? mode : 'bank';
    case 'DWELL_CLEARED':
      return 'none';
  }
}
