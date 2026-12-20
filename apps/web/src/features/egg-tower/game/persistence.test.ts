import { parseSavedState } from './persistence';
import { createInitialState } from './sim/simulation';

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

  it('round-trips a saved game state including loans and accounting', () => {
    const base = createInitialState();
    const state = {
      ...base,
      coins: 42.5,
      elapsed: 12.5,
      worker: { ...base.worker, x: 1.5, z: -2.5, facing: 0.4 },
      upgrades: { ...base.upgrades, worker: 3, kitchen: 3, queue: 2 },
      loans: [
        {
          id: 'medium' as const,
          remaining: 2_800,
          paid: 200,
          milestonesReached: 0,
        },
      ],
      accounting: {
        timer: 7,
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
    // World positions are re-seeded for the tile-grid map; progress persists.
    expect(loaded.worker).toMatchObject({ x: 0.5, z: 1.5, facing: 0.4 });
    expect(loaded.upgrades).toEqual(state.upgrades);
    expect(loaded.loans).toEqual(state.loans);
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
    raw.coops[2] = { ...raw.coops[2], eggs: 999 };
    raw.kitchen = { raw: 999, cooked: 999, cookTimer: 0 };
    raw.market = {
      ...raw.market,
      stand: { raw: 999, cooked: 999, rawRotten: 999, cookedRotten: 999 },
    };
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
    expect(parsed.coops[2]?.eggs).toBeLessThanOrEqual(4);
    expect(parsed.kitchen.raw).toBeLessThanOrEqual(8);
    expect(parsed.kitchen.cooked).toBeLessThanOrEqual(8);
    expect(
      parsed.market.stand.raw + parsed.market.stand.cooked,
    ).toBeLessThanOrEqual(6);
    expect(parsed.employees.autoCollector).toMatchObject({
      x: 4.5,
      z: -0.5,
      goal: 'idle',
      targetCoop: 0,
      carriedRaw: 2,
    });
    expect(parsed.employees.autoCollector.path).toEqual([]);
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
      ...initial.upgrades,
      kitchen: 3,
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
      phase: 'waiting',
      isStar: true,
      patience: 20,
    });
    expect(parsed.market.customers[0]?.anger).toBeCloseTo(0.4);
    expect(parsed.market.customers[1]?.phase).toBe('leaving');
    expect(parsed.market.stand).toMatchObject({ raw: 2, cooked: 1 });
  });

  it('migrates the legacy single loan into a taken medium loan', () => {
    const legacy = {
      ...serialized(createInitialState()),
      loans: undefined,
      loan: { remaining: 1_000, paid: 2_000, milestonesReached: 2 },
    };
    const parsed = parseSavedState(legacy);
    expect(parsed.loans).toEqual([
      { id: 'medium', remaining: 1_000, paid: 2_000, milestonesReached: 2 },
    ]);
  });

  it('sanitizes stacked loans, rot fields and explosions', () => {
    const base = serialized(createInitialState());
    const raw = {
      ...base,
      loans: [
        { id: 'small', remaining: 500, paid: 500, milestonesReached: 2 },
        { id: 'small', remaining: 100, paid: 0, milestonesReached: 0 },
        { id: 'bogus', remaining: 10, paid: 0, milestonesReached: 0 },
        { id: 'large', remaining: -50, paid: 9_999, milestonesReached: 99 },
      ],
      coops: [
        {
          ...base.coops[0],
          eggs: 99,
          rotten: 99,
          rotTimer: 999,
        },
      ],
      kitchen: {
        raw: 99,
        cooked: 99,
        rawRotten: 99,
        cookedRotten: 99,
        rawRotTimer: 999,
        cookedRotTimer: 999,
      },
      market: {
        ...base.market,
        stand: {
          raw: 0,
          cooked: 0,
          rawRotten: 99,
          cookedRotten: 99,
          rawRotTimer: 2,
          cookedRotTimer: 3,
        },
      },
      explosions: [{ id: 3, x: 1, z: 2, startedAt: 5 }, { nope: true }],
      stats: { ...base.stats, eggsRotten: 4, eggsTrashed: 2 },
    };
    const parsed = parseSavedState(raw);
    expect(parsed.loans).toEqual([
      { id: 'small', remaining: 500, paid: 500, milestonesReached: 2 },
      { id: 'large', remaining: 0, paid: 7_000, milestonesReached: 4 },
    ]);
    expect(parsed.coops[0]?.rotten).toBeLessThanOrEqual(4);
    expect(parsed.coops[0]?.rotTimer).toBeLessThanOrEqual(120);
    expect(parsed.kitchen.rawRotten).toBeLessThanOrEqual(8);
    expect(
      parsed.market.stand.rawRotten + parsed.market.stand.cookedRotten,
    ).toBeLessThanOrEqual(6);
    expect(parsed.explosions).toEqual([{ id: 3, x: 1, z: 2, startedAt: 5 }]);
    expect(parsed.stats.eggsRotten).toBe(4);
    expect(parsed.stats.eggsTrashed).toBe(2);
  });

  it('migrates an old save with an unbuilt silo to a pre-built level-1 silo', () => {
    const base = serialized(createInitialState());
    const legacy = {
      ...base,
      buildings: {
        ...base.buildings,
        silo: { built: false, corn: 4, level: 1, bank: 7 },
        barnBuilt: true,
      },
    };
    const parsed = parseSavedState(legacy);
    expect(parsed.buildings.silo.built).toBe(true);
    expect(parsed.buildings.silo.level).toBe(1);
    expect(parsed.buildings.silo.corn).toBe(4);
    expect(parsed.buildings.barnBuilt).toBe(true);
  });

  it('re-seeds transient truck, customers, weasels and dwell on load', () => {
    const base = serialized(createInitialState());
    const raw = {
      ...base,
      purchaseDwell: { stationId: 'upgrade-worker', elapsed: 2 },
      truck: { ...base.truck, phase: 'loading', x: 3.6, z: 4.7 },
      weasels: [{ id: 1, x: 0, z: 0, phase: 'digging', targetCoop: 0 }],
      market: {
        ...base.market,
        customers: base.market.customers.map((customer: { phase: string }) => ({
          ...customer,
          x: 99,
          z: 99,
        })),
      },
    };
    const parsed = parseSavedState(raw);
    expect(parsed.purchaseDwell).toBeNull();
    expect(parsed.truck.phase).toBe('away');
    expect(parsed.weasels).toEqual([]);
    for (const slot of parsed.market.customers) {
      expect(slot.x).toBeGreaterThanOrEqual(-16);
      expect(slot.x).toBeLessThanOrEqual(16);
      expect(slot.z).toBeGreaterThanOrEqual(-16);
      expect(slot.z).toBeLessThanOrEqual(11);
    }
  });

  it('restores the data-center level from the legacy skyscraperLevel key', () => {
    const base = serialized(createInitialState());
    const { dataCenterLevel: _ignored, ...legacyBase } = base;
    const legacy = { ...legacyBase, skyscraperLevel: 3 };
    expect(parseSavedState(legacy).dataCenterLevel).toBe(3);
    const current = { ...base, dataCenterLevel: 2 };
    expect(parseSavedState(current).dataCenterLevel).toBe(2);
  });
});
