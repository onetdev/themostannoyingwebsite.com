/**
 * Explicit phase machine for the game clock pause state.
 *
 * - `running`: clock advances at `speed`.
 * - `paused`: the player paused manually.
 * - `auto-paused`: the blocking Reset dialog is open. `pausedBeforeModal`
 *   remembers whether closing it should resume or stay manually paused.
 */
export type ClockPhase = 'running' | 'paused' | 'auto-paused';

export interface ClockPhaseState {
  phase: ClockPhase;
  pausedBeforeModal: boolean;
}

export type ClockEvent =
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'SET_PAUSED'; paused: boolean }
  | { type: 'MODAL_OPENED' }
  | { type: 'MODAL_CLOSED' };

export function transitionClockPhase(
  state: ClockPhaseState,
  event: ClockEvent,
): ClockPhaseState {
  switch (event.type) {
    case 'SET_PAUSED':
    case 'TOGGLE_PAUSE': {
      if (state.phase === 'auto-paused') return state;
      const paused =
        event.type === 'SET_PAUSED' ? event.paused : state.phase !== 'paused';
      return { phase: paused ? 'paused' : 'running', pausedBeforeModal: false };
    }
    case 'MODAL_OPENED':
      if (state.phase === 'auto-paused') return state;
      return {
        phase: 'auto-paused',
        pausedBeforeModal: state.phase === 'paused',
      };
    case 'MODAL_CLOSED':
      if (state.phase !== 'auto-paused') return state;
      return {
        phase: state.pausedBeforeModal ? 'paused' : 'running',
        pausedBeforeModal: false,
      };
  }
}

export const isClockPausedPhase = (phase: ClockPhase): boolean =>
  phase !== 'running';
