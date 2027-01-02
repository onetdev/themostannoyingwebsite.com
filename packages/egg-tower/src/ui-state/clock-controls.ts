/**
 * Explicit phase machine for the game clock pause state.
 *
 * - `running`: clock advances at `speed`.
 * - `paused`: the player paused manually.
 * - `auto-paused`: the blocking Reset dialog is open. `pausedBeforeModal`
 *   remembers whether closing it should resume or stay manually paused.
 * - `overlay-paused`: a full-screen overlay (the purchase tree) is open.
 *   `pausedBeforeOverlay` remembers the manual pause intent, so closing the
 *   overlay never changes whether the player had paused on purpose.
 */
export type ClockPhase =
  'running' | 'paused' | 'auto-paused' | 'overlay-paused';

export interface ClockPhaseState {
  phase: ClockPhase;
  pausedBeforeModal: boolean;
  pausedBeforeOverlay: boolean;
}

export type ClockEvent =
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'SET_PAUSED'; paused: boolean }
  | { type: 'MODAL_OPENED' }
  | { type: 'MODAL_CLOSED' }
  | { type: 'OVERLAY_OPENED' }
  | { type: 'OVERLAY_CLOSED' };

/** The manual pause intent underneath any temporary pause owner. */
function manualPaused(phase: ClockPhase): boolean {
  return phase === 'paused';
}

export function transitionClockPhase(
  state: ClockPhaseState,
  event: ClockEvent,
): ClockPhaseState {
  switch (event.type) {
    case 'SET_PAUSED':
    case 'TOGGLE_PAUSE': {
      if (state.phase === 'auto-paused' || state.phase === 'overlay-paused') {
        return state;
      }
      const paused =
        event.type === 'SET_PAUSED' ? event.paused : state.phase !== 'paused';
      return {
        phase: paused ? 'paused' : 'running',
        pausedBeforeModal: false,
        pausedBeforeOverlay: false,
      };
    }
    case 'MODAL_OPENED':
      if (state.phase === 'auto-paused') return state;
      return {
        phase: 'auto-paused',
        pausedBeforeModal: manualPaused(state.phase),
        pausedBeforeOverlay: state.pausedBeforeOverlay,
      };
    case 'MODAL_CLOSED':
      if (state.phase !== 'auto-paused') return state;
      if (state.pausedBeforeOverlay) {
        return {
          phase: 'overlay-paused',
          pausedBeforeModal: false,
          pausedBeforeOverlay: state.pausedBeforeOverlay,
        };
      }
      return {
        phase: state.pausedBeforeModal ? 'paused' : 'running',
        pausedBeforeModal: false,
        pausedBeforeOverlay: false,
      };
    case 'OVERLAY_OPENED':
      if (state.phase === 'overlay-paused') return state;
      return {
        phase: 'overlay-paused',
        pausedBeforeModal: state.pausedBeforeModal,
        pausedBeforeOverlay: manualPaused(state.phase),
      };
    case 'OVERLAY_CLOSED':
      if (state.phase !== 'overlay-paused') return state;
      return {
        phase: state.pausedBeforeOverlay ? 'paused' : 'running',
        pausedBeforeModal: false,
        pausedBeforeOverlay: false,
      };
  }
}

export const isClockPausedPhase = (phase: ClockPhase): boolean =>
  phase !== 'running';
