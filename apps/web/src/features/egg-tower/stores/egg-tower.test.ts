/**
 * @jest-environment jsdom
 */
import { EGG_TOWER_SAVE_KEY, type GameState } from '../game';
import { encodeStatHistory } from '../game/stats-history';
import { useEggTowerStore } from './egg-tower';

describe('Egg Tower save store', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('packs stat history into baseline plus increments in localStorage', () => {
    const state: GameState = {
      ...useEggTowerStore.getState().game,
      elapsed: 120,
      stats: {
        ...useEggTowerStore.getState().game.stats,
        eggsLaid: 30,
        eggsCollected: 25,
        eggsCooked: 18,
        eggsSold: 12,
      },
      statsHistory: [
        {
          at: 0,
          eggsLaid: 0,
          eggsCollected: 0,
          eggsCooked: 0,
          eggsSold: 0,
        },
        {
          at: 60,
          eggsLaid: 12,
          eggsCollected: 10,
          eggsCooked: 6,
          eggsSold: 4,
        },
        {
          at: 120,
          eggsLaid: 30,
          eggsCollected: 25,
          eggsCooked: 18,
          eggsSold: 12,
        },
      ],
    };

    useEggTowerStore.getState().setGame(state);

    const stored = JSON.parse(
      window.localStorage.getItem(EGG_TOWER_SAVE_KEY) ?? '{}',
    ) as {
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
    expect(stored.state?.game?.statsHistory).toEqual({
      from: 0,
      base: [0, 0, 0, 0],
      steps: [
        [12, 10, 6, 4],
        [18, 15, 12, 8],
      ],
    });
  });

  it('hydrates the packed history back into cumulative samples', async () => {
    const statsHistory = [
      {
        at: 0,
        eggsLaid: 0,
        eggsCollected: 0,
        eggsCooked: 0,
        eggsSold: 0,
      },
      {
        at: 60,
        eggsLaid: 12,
        eggsCollected: 10,
        eggsCooked: 6,
        eggsSold: 4,
      },
    ];
    const game = {
      ...useEggTowerStore.getState().game,
      elapsed: 60,
      stats: {
        ...useEggTowerStore.getState().game.stats,
        eggsLaid: 12,
        eggsCollected: 10,
        eggsCooked: 6,
        eggsSold: 4,
      },
      statsHistory: encodeStatHistory(statsHistory),
    };
    window.localStorage.setItem(
      EGG_TOWER_SAVE_KEY,
      JSON.stringify({ state: { game }, version: 2 }),
    );

    await useEggTowerStore.persist.rehydrate();

    expect(useEggTowerStore.getState().game.statsHistory).toEqual(statsHistory);
  });

  it('marks the store hydrated when rehydrating without a saved game', async () => {
    useEggTowerStore.setState({ hasHydrated: false });
    window.localStorage.clear();

    await useEggTowerStore.persist.rehydrate();

    expect(useEggTowerStore.getState().hasHydrated).toBe(true);
  });
});
