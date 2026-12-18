import { EGG_TOWER_SAVE_KEY } from './config';
import {
  clearSavedState,
  loadSavedState,
  parseSavedState,
  saveState,
} from './persistence';
import { createInitialState } from './simulation';

function createMemoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
}

describe('egg tower persistence', () => {
  it('returns a fresh state when storage is empty or has invalid JSON', () => {
    const storage = createMemoryStorage();
    expect(loadSavedState(storage)).toEqual(createInitialState());

    storage.setItem(EGG_TOWER_SAVE_KEY, '{broken');
    expect(loadSavedState(storage)).toEqual(createInitialState());
  });

  it('round-trips a saved game state', () => {
    const storage = createMemoryStorage();
    const state = {
      ...createInitialState(),
      coins: 42,
      elapsed: 12.5,
      upgrades: { coop: 2, worker: 3, market: 1, kitchen: 4, queue: 2 },
      stats: {
        ...createInitialState().stats,
        eggsCollected: 11,
        eggsCooked: 5,
        eggsSold: 9,
      },
    };

    saveState(state, storage);
    const loaded = loadSavedState(storage);

    expect(loaded.coins).toBe(42);
    expect(loaded.elapsed).toBe(12.5);
    expect(loaded.upgrades).toEqual(state.upgrades);
    expect(loaded.stats).toEqual(state.stats);
  });

  it('migrates unknown versions and clamps malformed upgrade levels', () => {
    const initial = createInitialState();
    expect(
      parseSavedState({ version: 99, coins: 1000, upgrades: { coop: 5 } }),
    ).toEqual(initial);

    const parsed = parseSavedState({
      version: 1,
      coins: -50,
      upgrades: { coop: 99, worker: 0, market: 'x', kitchen: 3 },
    });

    expect(parsed.coins).toBe(0);
    expect(parsed.upgrades).toEqual({
      coop: 5,
      worker: 1,
      market: 1,
      kitchen: 3,
      queue: 1,
    });
    expect(parsed.coops).toHaveLength(initial.coops.length);
  });

  it('keeps coop ids from the fresh layout when restoring saved coops', () => {
    const state = createInitialState();
    if (state.coops[0]) {
      state.coops[0].eggs = 3;
    }
    const parsed = parseSavedState({
      ...JSON.parse(JSON.stringify(state)),
      coops: [{ id: 'coop-1', eggs: 2, layTimer: 0.5 }],
    });

    expect(parsed.coops[0]?.eggs).toBe(2);
    expect(parsed.coops[0]?.layTimer).toBe(0.5);
    expect(parsed.coops[1]?.eggs).toBe(state.coops[1]?.eggs);
  });

  it('restores queued customers and stand stock while sanitizing bad entries', () => {
    const state = createInitialState();
    const front = state.market.customers[0];
    if (!front) {
      throw new Error('expected an initial customer');
    }
    const raw = {
      ...JSON.parse(JSON.stringify(state)),
      market: {
        ...JSON.parse(JSON.stringify(state.market)),
        customers: [
          {
            ...front,
            phase: 'walking',
            isStar: true,
            anger: 0.4,
            patience: 20,
          },
          { ...front, id: 2, phase: 'leaving', served: true },
          { bad: true },
        ],
        stand: { raw: 2, cooked: 1 },
      },
    };

    const parsed = parseSavedState(raw);

    expect(parsed.market.customers).toHaveLength(2);
    expect(parsed.market.customers[0]).toMatchObject({
      id: 1,
      phase: 'walking',
      isStar: true,
      patience: 20,
    });
    expect(parsed.market.customers[0]?.anger).toBeCloseTo(0.4);
    expect(parsed.market.customers[1]?.phase).toBe('leaving');
    expect(parsed.market.stand).toEqual({ raw: 2, cooked: 1 });
  });

  it('clears the saved farm without touching other keys', () => {
    const storage = createMemoryStorage();
    storage.setItem('other-key', 'keep-me');
    saveState(createInitialState(), storage);

    clearSavedState(storage);

    expect(storage.getItem(EGG_TOWER_SAVE_KEY)).toBeNull();
    expect(storage.getItem('other-key')).toBe('keep-me');
  });

  it('survives storage implementations that throw', () => {
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };

    expect(loadSavedState(throwing)).toEqual(createInitialState());
    expect(() => saveState(createInitialState(), throwing)).not.toThrow();
    expect(() => clearSavedState(throwing)).not.toThrow();
  });
});
