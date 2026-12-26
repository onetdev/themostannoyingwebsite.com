import { create } from 'zustand';

/**
 * Transient playback controls (pause + speed multiplier). Deliberately kept
 * out of the saved GameState so a paused game never resumes paused, and so the
 * simulation store payload stays lean.
 */
export type GameSpeed = 1 | 2 | 3;

interface ClockControlsState {
  isPaused: boolean;
  speed: GameSpeed;
  /** True while auto-paused because an overlay/modal is open. */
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

export const useClockControls = create<ClockControlsState>((set, get) => ({
  isPaused: false,
  speed: 1,
  isAutoPaused: false,
  isOverlayOpen: false,
  speedBeforeAutoPause: 1,
  setPaused: (paused) => set({ isPaused: paused }),
  togglePaused: () => set((state) => ({ isPaused: !state.isPaused })),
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
          isOverlayOpen: true,
          isAutoPaused: true,
          speedBeforeAutoPause: state.speed,
        };
      }
      return {
        isOverlayOpen: false,
        isAutoPaused: false,
        speed: state.speedBeforeAutoPause,
      };
    }),
  isPausedNow: () => {
    const state = get();
    return state.isPaused || state.isAutoPaused;
  },
}));
