import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { persistenceConfig } from '#/config';
import {
  createInitialState,
  type GameState,
  parseSavedState,
  rollIslandSeed,
} from '#/game';
import {
  encodeStatHistory,
  type StoredStatHistory,
} from '#/game/stats-history';

interface EggTowerStoreState {
  /** Current simulation snapshot; the single source of truth for the game. */
  game: GameState;
  /** True once the persisted save has been hydrated on the client. */
  hasHydrated: boolean;
  setGame: (game: GameState) => void;
  /** Fresh farm; pass a seed to reuse a rendered island layout. */
  resetGame: (islandSeed?: number) => void;
  setHasHydrated: (hasHydrated: boolean) => void;
}

/** The save packs the stat history into a baseline plus per-minute steps. */
type PersistedGame = Omit<GameState, 'statsHistory'> & {
  statsHistory: StoredStatHistory;
};

type PersistedEggTowerState = {
  game: PersistedGame;
};

function packGame(game: GameState): PersistedGame {
  return {
    ...game,
    statsHistory: encodeStatHistory(game.statsHistory),
  };
}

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
  persist<EggTowerStoreState, [], [], PersistedEggTowerState>(
    (set) => ({
      game: createInitialState(),
      hasHydrated: false,
      setGame: (game) => set({ game }),
      resetGame: (islandSeed) =>
        set({ game: createInitialState(islandSeed ?? rollIslandSeed()) }),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: persistenceConfig.saveKey,
      version: persistenceConfig.saveVersion,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (state): PersistedEggTowerState => ({
        game: packGame(state.game),
      }),
      // The stored payload is already `{ game }`; parse once in `merge`.
      migrate: (persistedState) => persistedState as PersistedEggTowerState,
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
