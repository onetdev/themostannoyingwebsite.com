import { parseSavedState } from './persistence';
import { createInitialState } from './simulation';

function serialized<T>(state: T): T {
  return JSON.parse(JSON.stringify(state)) as T;
}

describe('egg tower persistence', () => {
  it('falls back to a fresh state for unknown versions or missing data', () => {
    expect(parseSavedState(null)).toEqual(createInitialState());
    expect(parseSavedState({ version: 99, coins: 1000 })).toEqual(
      createInitialState(),
    );
  });

  it('round-trips a saved game state including loan and accounting', () => {
    const base = createInitialState();
    const state = {
      ...base,
      coins: 42.5,
      elapsed: 12.5,
      worker: { ...base.worker, x: 1.5, z: -2.5, facing: 0.4 },
      upgrades: { worker: 3, market: 1, kitchen: 3, queue: 2 },
      loan: { remaining: 2_800, paid: 200, milestonesReached: 0 },
      accounting: {
        timer: 7,
        feedUnpaid: false,
        payrollUnpaid: true,
        negativeStreak: 1,
      },
      stats: {
        ...base.stats,
        eggsCollected: 11,
        eggsCooked: 5,
        eggsSold: 9,
      },
    };

    const loaded = parseSavedState(serialized(state));

    expect(loaded.coins).toBe(42.5);
    expect(loaded.elapsed).toBe(12.5);
    expect(loaded.worker).toMatchObject({ x: 1.5, z: -2.5, facing: 0.4 });
    expect(loaded.upgrades).toEqual(state.upgrades);
    expect(loaded.loan).toEqual(state.loan);
    expect(loaded.accounting).toEqual(state.accounting);
    expect(loaded.stats).toEqual(state.stats);
  });

  it('restores unlocked coop plots, bank pools, employees and purchase banks', () => {
    const state = createInitialState();
    const raw = JSON.parse(JSON.stringify(state));
    raw.coops[1] = {
      ...raw.coops[1],
      unlocked: true,
      hens: 99,
      bank: 123.45,
      quotaLevel: 2,
      quotaBank: 12,
      storageLevel: 2,
      storageBank: 9,
    };
    raw.coops[2] = { ...raw.coops[2], unlocked: false, hens: 4, bank: 50 };
    raw.coops[3] = { ...raw.coops[3], eggs: 999 };
    raw.kitchen = { raw: 999, cooked: 999, cookTimer: 0 };
    raw.market = { ...raw.market, stand: { raw: 999, cooked: 999 } };
    raw.automation.autoCollector = true;
    raw.employees.autoCollector = {
      ...raw.employees.autoCollector,
      x: 1.2,
      z: -2.3,
      goal: 'collect',
      targetCoop: 2,
      path: [{ x: 0.6, z: -2.3 }],
      carriedRaw: 2,
    };
    raw.purchaseBanks = {
      'upgrade-worker': 40,
      'automation-autoCook': 150,
      bogus: -5,
    };

    const parsed = parseSavedState(raw);

    expect(parsed.coops[1]?.unlocked).toBe(true);
    expect(parsed.coops[1]?.hens).toBe(5);
    expect(parsed.coops[1]?.bank).toBe(123.45);
    expect(parsed.coops[2]?.unlocked).toBe(false);
    expect(parsed.coops[2]?.hens).toBe(0);
    expect(parsed.coops[2]?.bank).toBe(50);
    expect(parsed.coops[1]?.quotaLevel).toBe(2);
    expect(parsed.coops[1]?.quotaBank).toBe(12);
    expect(parsed.coops[1]?.storageLevel).toBe(2);
    expect(parsed.coops[1]?.storageBank).toBe(9);
    // Legacy saves that only had a speed level are mapped onto quota/storage.
    raw.coops[1] = {
      ...raw.coops[1],
      quotaLevel: undefined,
      quotaBank: undefined,
      storageLevel: undefined,
      speedLevel: 3,
      speedBank: 7,
    };
    const migrated = parseSavedState(raw);
    expect(migrated.coops[1]?.quotaLevel).toBe(3);
    expect(migrated.coops[1]?.quotaBank).toBe(7);
    expect(migrated.coops[1]?.storageLevel).toBe(3);
    expect(parsed.coops[3]?.eggs).toBeLessThanOrEqual(4);
    expect(parsed.kitchen.raw).toBeLessThanOrEqual(8);
    expect(parsed.kitchen.cooked).toBeLessThanOrEqual(8);
    expect(
      parsed.market.stand.raw + parsed.market.stand.cooked,
    ).toBeLessThanOrEqual(6);
    expect(parsed.employees.autoCollector).toMatchObject({
      x: 1.2,
      z: -2.3,
      goal: 'collect',
      targetCoop: 2,
      carriedRaw: 2,
    });
    expect(parsed.employees.autoCollector.path).toEqual([{ x: 0.6, z: -2.3 }]);
    expect(parsed.purchaseBanks).toEqual({
      'upgrade-worker': 40,
      'automation-autoCook': 150,
    });
  });

  it('sanitizes malformed numbers and upgrade levels', () => {
    const initial = createInitialState();
    const parsed = parseSavedState({
      version: 2,
      coins: -50,
      upgrades: { worker: 0, market: 'x', kitchen: 3 },
    });

    expect(parsed.coins).toBe(-50);
    expect(parsed.upgrades).toEqual({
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
      ...serialized(state),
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
      ...serialized(state),
      market: {
        ...serialized(state.market),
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
});
