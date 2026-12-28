/**
 * Explicit phase machine for the game clock pause state.
 *
 * - `running`: clock advances at `speed`.
 * - `paused`: the player paused manually.
 * - `auto-paused`: an overlay/modal is open; the player's speed is saved and
 *   restored when the overlay closes.
 */
export type ClockPhase = 'running' | 'paused' | 'auto-paused';

export type ClockEvent =
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'SET_PAUSED'; paused: boolean }
  | { type: 'OVERLAY_OPENED' }
  | { type: 'OVERLAY_CLOSED' };

export function transitionClockPhase(
  phase: ClockPhase,
  event: ClockEvent,
): ClockPhase {
  switch (event.type) {
    case 'SET_PAUSED':
      if (phase === 'auto-paused') return phase;
      return event.paused ? 'paused' : 'running';
    case 'TOGGLE_PAUSE':
      if (phase === 'auto-paused') return phase;
      return phase === 'paused' ? 'running' : 'paused';
    case 'OVERLAY_OPENED':
      return 'auto-paused';
    case 'OVERLAY_CLOSED':
      return phase === 'auto-paused' ? 'running' : phase;
  }
}

export const isClockPausedPhase = (phase: ClockPhase): boolean =>
  phase !== 'running';
