import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  createInitialState,
  EGG_TOWER_SAVE_KEY,
  EGG_TOWER_SAVE_VERSION,
  type GameState,
  parseSavedState,
} from '../game';

interface EggTowerStoreState {
  /** Current simulation snapshot; the single source of truth for the game. */
  game: GameState;
  /** True once the persisted save has been hydrated on the client. */
  hasHydrated: boolean;
  setGame: (game: GameState) => void;
  resetGame: () => void;
  setHasHydrated: (hasHydrated: boolean) => void;
}

type PersistedEggTowerState = Pick<EggTowerStoreState, 'game'>;

function pickPersistedGame(persistedState: unknown): unknown {
  if (
    typeof persistedState === 'object' &&
    persistedState !== null &&
    'game' in persistedState
  ) {
    return (persistedState as { game?: unknown }).game;
  }
  return undefined;
}

/**
 * Local Egg Tower store. State lives here (Zustand) and is persisted through
 * the `persist` middleware — components and the scene must never write to
 * `localStorage` directly.
 */
export const useEggTowerStore = create<EggTowerStoreState>()(
  persist(
    (set) => ({
      game: createInitialState(),
      hasHydrated: false,
      setGame: (game) => set({ game }),
      resetGame: () => set({ game: createInitialState() }),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: EGG_TOWER_SAVE_KEY,
      version: EGG_TOWER_SAVE_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (state): PersistedEggTowerState => ({ game: state.game }),
      migrate: (persistedState) => ({
        game: parseSavedState(pickPersistedGame(persistedState)),
      }),
      merge: (persistedState, currentState) => {
        const rawGame = pickPersistedGame(persistedState);
        if (rawGame === undefined) {
          return currentState;
        }
        return { ...currentState, game: parseSavedState(rawGame) };
      },
      onRehydrateStorage: (state) => () => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
