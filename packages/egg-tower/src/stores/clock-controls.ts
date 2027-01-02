import { create } from 'zustand';
import {
  type ClockPhase,
  type ClockPhaseState,
  isClockPausedPhase,
  transitionClockPhase,
} from '../ui-state/clock-controls';

export type { ClockPhase };

/**
 * Transient playback controls (pause + speed multiplier). Deliberately kept
 * out of the saved GameState so a paused game never resumes paused, and so the
 * simulation store payload stays lean.
 */
export type GameSpeed = 1 | 2 | 3;

interface ClockControlsState extends ClockPhaseState {
  speed: GameSpeed;
  setPaused: (paused: boolean) => void;
  togglePaused: () => void;
  setSpeed: (speed: GameSpeed) => void;
  cycleSpeed: () => void;
  setModalPaused: (paused: boolean) => void;
  setOverlayPaused: (paused: boolean) => void;
}

type ClockPhaseSnapshot = Pick<ClockControlsState, 'phase'>;

/** Effective pause for simulation and combined playback controls. */
export const selectIsPaused = (state: ClockPhaseSnapshot): boolean =>
  isClockPausedPhase(state.phase);

/** Player-owned pause, excluding the temporary Reset-dialog auto-pause. */
export const selectIsManuallyPaused = (state: ClockPhaseSnapshot): boolean =>
  state.phase === 'paused';

export const useClockControls = create<ClockControlsState>((set) => ({
  phase: 'running',
  pausedBeforeModal: false,
  pausedBeforeOverlay: false,
  speed: 1,
  setPaused: (paused) =>
    set((state) => transitionClockPhase(state, { type: 'SET_PAUSED', paused })),
  togglePaused: () =>
    set((state) => transitionClockPhase(state, { type: 'TOGGLE_PAUSE' })),
  setSpeed: (speed) => set({ speed }),
  cycleSpeed: () =>
    set((state) => ({
      speed: state.speed === 1 ? 2 : state.speed === 2 ? 3 : 1,
    })),
  setModalPaused: (paused) =>
    set((state) =>
      transitionClockPhase(state, {
        type: paused ? 'MODAL_OPENED' : 'MODAL_CLOSED',
      }),
    ),
  setOverlayPaused: (paused) =>
    set((state) =>
      transitionClockPhase(state, {
        type: paused ? 'OVERLAY_OPENED' : 'OVERLAY_CLOSED',
      }),
    ),
}));
