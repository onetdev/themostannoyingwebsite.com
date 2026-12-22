/**
 * @jest-environment jsdom
 */
import * as gameModule from '../game';
import {
  EGG_TOWER_SAVE_KEY,
  EGG_TOWER_SAVE_VERSION,
  type GameState,
} from '../game';
import { encodeStatHistory } from '../game/stats-history';
import { useEggTowerStore } from './egg-tower';

jest.mock('../game', () => {
  const actual = jest.requireActual('../game') as typeof import('../game');
  return {
    ...actual,
    parseSavedState: jest.fn(actual.parseSavedState),
  };
});

type HistorySample = GameState['statsHistory'][number];

function sample(
  at: number,
  overrides: Partial<Omit<HistorySample, 'at'>> = {},
): HistorySample {
  return {
    at,
    eggsLaid: overrides.eggsLaid ?? 0,
    eggsCollected: overrides.eggsCollected ?? 0,
    eggsCooked: overrides.eggsCooked ?? 0,
    eggsSold: overrides.eggsSold ?? 0,
    milkProduced: overrides.milkProduced ?? 0,
    milkCollected: overrides.milkCollected ?? 0,
    milkChurned: overrides.milkChurned ?? 0,
    milkSold: overrides.milkSold ?? 0,
  };
}

describe('Egg Tower save store', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('packs stat history into baseline plus increments in localStorage', () => {
    const initial = useEggTowerStore.getState().game;
    const state: GameState = {
      ...initial,
      elapsed: 120,
      stats: {
        ...initial.stats,
        eggsLaid: 30,
        eggsCollected: 25,
        eggsCooked: 18,
        eggsSold: 12,
        milkProduced: 9,
        milkCollected: 7,
        milkChurned: 4,
        milkSold: 3,
      },
      statsHistory: [
        sample(0),
        sample(60, {
          eggsLaid: 12,
          eggsCollected: 10,
          eggsCooked: 6,
          eggsSold: 4,
          milkProduced: 5,
          milkCollected: 4,
          milkChurned: 2,
          milkSold: 1,
        }),
        sample(120, {
          eggsLaid: 30,
          eggsCollected: 25,
          eggsCooked: 18,
          eggsSold: 12,
          milkProduced: 9,
          milkCollected: 7,
          milkChurned: 4,
          milkSold: 3,
        }),
      ],
    };

    useEggTowerStore.getState().setGame(state);

    const stored = JSON.parse(
      window.localStorage.getItem(EGG_TOWER_SAVE_KEY) ?? '{}',
    ) as {
      version?: number;
      state?: {
        game?: {
          statsHistory?: {
            from: number;
            base: number[];
            steps: number[][];
          };
        };
      };
    };
    expect(stored.version).toBe(EGG_TOWER_SAVE_VERSION);
    expect(stored.state?.game?.statsHistory).toEqual({
      from: 0,
      base: [0, 0, 0, 0, 0, 0, 0, 0],
      steps: [
        [12, 10, 6, 4, 5, 4, 2, 1],
        [18, 15, 12, 8, 4, 3, 2, 2],
      ],
    });
  });

  it('hydrates the packed history back into cumulative samples', async () => {
    const statsHistory = [
      sample(0),
      sample(60, {
        eggsLaid: 12,
        eggsCollected: 10,
        eggsCooked: 6,
        eggsSold: 4,
        milkProduced: 5,
        milkCollected: 4,
        milkChurned: 2,
        milkSold: 1,
      }),
    ];
    const initial = useEggTowerStore.getState().game;
    const game = {
      ...initial,
      elapsed: 60,
      stats: {
        ...initial.stats,
        eggsLaid: 12,
        eggsCollected: 10,
        eggsCooked: 6,
        eggsSold: 4,
        milkProduced: 5,
        milkCollected: 4,
        milkChurned: 2,
        milkSold: 1,
      },
      statsHistory: encodeStatHistory(statsHistory),
    };
    window.localStorage.setItem(
      EGG_TOWER_SAVE_KEY,
      JSON.stringify({ state: { game }, version: EGG_TOWER_SAVE_VERSION }),
    );

    await useEggTowerStore.persist.rehydrate();

    expect(useEggTowerStore.getState().game.statsHistory).toEqual(statsHistory);
  });

  it('migrates a legacy v2 save with four-value history on rehydrate', async () => {
    const initial = useEggTowerStore.getState().game;
    const legacyGame = {
      ...initial,
      version: 2,
      elapsed: 60,
      stats: {
        ...initial.stats,
        eggsLaid: 12,
        eggsCollected: 10,
        eggsCooked: 6,
        eggsSold: 4,
      },
      coops: [
        ...initial.coops,
        { ...initial.coops[0], id: 'coop-2' },
        { ...initial.coops[0], id: 'coop-3' },
      ],
      statsHistory: {
        from: 0,
        base: [0, 0, 0, 0],
        steps: [[12, 10, 6, 4]],
      },
    };
    window.localStorage.setItem(
      EGG_TOWER_SAVE_KEY,
      JSON.stringify({ state: { game: legacyGame }, version: 2 }),
    );

    const parseSavedState = jest.mocked(gameModule.parseSavedState);
    parseSavedState.mockClear();
    await useEggTowerStore.persist.rehydrate();
    expect(parseSavedState).toHaveBeenCalledTimes(1);

    const loaded = useEggTowerStore.getState().game;
    expect(loaded.version).toBe(EGG_TOWER_SAVE_VERSION);
    expect(loaded.coops).toHaveLength(1);
    expect(loaded.statsHistory).toEqual([
      sample(0),
      sample(60, {
        eggsLaid: 12,
        eggsCollected: 10,
        eggsCooked: 6,
        eggsSold: 4,
      }),
    ]);

    const stored = JSON.parse(
      window.localStorage.getItem(EGG_TOWER_SAVE_KEY) ?? '{}',
    ) as {
      version?: number;
      state?: { game?: { version?: number; statsHistory?: unknown } };
    };
    expect(stored.version).toBe(EGG_TOWER_SAVE_VERSION);
    expect(stored.state?.game?.version).toBe(EGG_TOWER_SAVE_VERSION);
    expect(stored.state?.game?.statsHistory).toEqual({
      from: 0,
      base: [0, 0, 0, 0, 0, 0, 0, 0],
      steps: [[12, 10, 6, 4, 0, 0, 0, 0]],
    });
  });

  it('marks the store hydrated when rehydrating without a saved game', async () => {
    useEggTowerStore.setState({ hasHydrated: false });
    window.localStorage.clear();

    await useEggTowerStore.persist.rehydrate();

    expect(useEggTowerStore.getState().hasHydrated).toBe(true);
  });
});
