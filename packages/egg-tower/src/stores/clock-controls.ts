import { create } from 'zustand';
import {
  type ClockPhase,
  isClockPausedPhase,
  transitionClockPhase,
} from '../state-machine/clock-controls';

export type { ClockPhase };

/**
 * Transient playback controls (pause + speed multiplier). Deliberately kept
 * out of the saved GameState so a paused game never resumes paused, and so the
 * simulation store payload stays lean.
 */
export type GameSpeed = 1 | 2 | 3;

interface ClockControlsState {
  phase: ClockPhase;
  /** Derived: the player paused manually or the Reset dialog auto-paused. */
  isPaused: boolean;
  speed: GameSpeed;
  /** True while auto-paused because the blocking Reset dialog is open. */
  isAutoPaused: boolean;
  isOverlayOpen: boolean;
  /** Speed the player selected before auto-pause kicked in (restored on close). */
  speedBeforeAutoPause: GameSpeed;
  setPaused: (paused: boolean) => void;
  togglePaused: () => void;
  setSpeed: (speed: GameSpeed) => void;
  cycleSpeed: () => void;
  setOverlayOpen: (open: boolean) => void;
  /** Effective: paused manually or by an overlay. */
  isPausedNow: () => boolean;
}

const pausedFields = (phase: ClockPhase) => ({
  phase,
  isPaused: phase === 'paused',
  isAutoPaused: phase === 'auto-paused',
});

export const useClockControls = create<ClockControlsState>((set, get) => ({
  ...pausedFields('running'),
  speed: 1,
  isOverlayOpen: false,
  speedBeforeAutoPause: 1,
  setPaused: (paused) =>
    set((state) =>
      pausedFields(
        transitionClockPhase(state.phase, { type: 'SET_PAUSED', paused }),
      ),
    ),
  togglePaused: () =>
    set((state) =>
      pausedFields(transitionClockPhase(state.phase, { type: 'TOGGLE_PAUSE' })),
    ),
  setSpeed: (speed) => set({ speed }),
  cycleSpeed: () =>
    set((state) => ({
      speed: state.speed === 1 ? 2 : state.speed === 2 ? 3 : 1,
    })),
  setOverlayOpen: (open) =>
    set((state) => {
      if (open === state.isOverlayOpen) {
        return state;
      }
      if (open) {
        // Auto-pause on overlay open; remember the player's speed for restore.
        return {
          ...pausedFields(
            transitionClockPhase(state.phase, { type: 'OVERLAY_OPENED' }),
          ),
          isOverlayOpen: true,
          speedBeforeAutoPause: state.speed,
        };
      }
      return {
        ...pausedFields(
          transitionClockPhase(state.phase, { type: 'OVERLAY_CLOSED' }),
        ),
        isOverlayOpen: false,
        speed: state.speedBeforeAutoPause,
      };
    }),
  isPausedNow: () => isClockPausedPhase(get().phase),
}));
