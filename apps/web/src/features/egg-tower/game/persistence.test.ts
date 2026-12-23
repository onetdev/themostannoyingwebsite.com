import { EGG_TOWER_SAVE_VERSION } from './config';
import { parseSavedState } from './persistence';
import { updateTruck } from './sim/sim-truck';
import { createInitialState } from './sim/simulation';
import type { GameState, SimulationEvent } from './types';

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
      upgrades: { ...base.upgrades, worker: 3, kitchen: 3, bakery: 2 },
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
    expect(loaded.worker).toMatchObject({ x: 1.5, z: 17.5, facing: 0.4 });
    expect(loaded.upgrades).toEqual(state.upgrades);
    expect(loaded.loans).toEqual(state.loans);
    expect(loaded.accounting).toEqual(state.accounting);
    expect(loaded.stats).toEqual(state.stats);
  });

  it('restores the single coop state, bank pools, employees and purchase banks', () => {
    const state = createInitialState();
    const raw = JSON.parse(JSON.stringify(state));
    raw.coops[0] = {
      ...raw.coops[0],
      unlocked: true,
      hens: 99,
      bank: 123.45,
      quotaLevel: 2,
      quotaBank: 12,
      storageLevel: 2,
      storageBank: 9,
    };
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

    expect(parsed.coops).toHaveLength(1);
    expect(parsed.coops[0]?.unlocked).toBe(true);
    expect(parsed.coops[0]?.hens).toBe(8);
    expect(parsed.coops[0]?.bank).toBe(123.45);
    expect(parsed.coops[0]?.quotaLevel).toBe(2);
    expect(parsed.coops[0]?.quotaBank).toBe(12);
    expect(parsed.coops[0]?.storageLevel).toBe(2);
    expect(parsed.coops[0]?.storageBank).toBe(9);
    // Legacy saves that only had a speed level are mapped onto quota/storage.
    raw.coops[0] = {
      ...raw.coops[0],
      quotaLevel: undefined,
      quotaBank: undefined,
      storageLevel: undefined,
      speedLevel: 3,
      speedBank: 7,
    };
    const migrated = parseSavedState(raw);
    expect(migrated.coops[0]?.quotaLevel).toBe(3);
    expect(migrated.coops[0]?.quotaBank).toBe(7);
    expect(migrated.coops[0]?.storageLevel).toBe(3);
    expect(parsed.kitchen.raw).toBeLessThanOrEqual(8);
    expect(parsed.kitchen.cooked).toBeLessThanOrEqual(8);
    expect(
      parsed.market.stand.raw + parsed.market.stand.cooked,
    ).toBeLessThanOrEqual(6);
    expect(parsed.employees.autoCollector).toMatchObject({
      x: 4.5,
      z: 13.5,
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

  it('restores a valid cheat time override and drops invalid ones', () => {
    const base = createInitialState();
    const raw = JSON.parse(JSON.stringify(base));
    raw.cheats.timeOverride = 'midnight';
    expect(parseSavedState(raw).cheats.timeOverride).toBe('midnight');
    raw.cheats.timeOverride = 'noon';
    expect(parseSavedState(raw).cheats.timeOverride).toBe('noon');
    raw.cheats.timeOverride = 'mars';
    expect(parseSavedState(raw).cheats.timeOverride).toBeNull();
    delete raw.cheats.timeOverride;
    expect(parseSavedState(raw).cheats.timeOverride).toBeNull();
  });

  it('sanitizes malformed numbers and upgrade levels', () => {
    const initial = createInitialState();
    const parsed = parseSavedState({
      version: 4,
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
      coops: [
        { id: 'coop-1', eggs: 2, layTimer: 0.5 },
        { id: 'coop-2', eggs: 3 },
      ],
    });

    expect(parsed.coops).toHaveLength(1);
    expect(parsed.coops[0]?.eggs).toBe(2);
    expect(parsed.coops[0]?.layTimer).toBe(0.5);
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
    expect(parsed.coops[0]?.rotten).toBeLessThanOrEqual(6);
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
        silo: { built: false, wheat: 4, level: 1, bank: 7 },
        barnBuilt: true,
      },
    };
    const parsed = parseSavedState(legacy);
    expect(parsed.buildings.silo.built).toBe(true);
    expect(parsed.buildings.silo.level).toBe(1);
    expect(parsed.buildings.silo.wheat).toBe(4);
    expect(parsed.buildings.barnBuilt).toBe(true);
  });

  it('round-trips the packed stat history and restores cumulative samples', () => {
    const base = createInitialState();
    const history = [
      {
        at: 0,
        eggsLaid: 0,
        eggsCollected: 0,
        eggsCooked: 0,
        eggsSold: 0,
        milkProduced: 0,
        milkCollected: 0,
        milkChurned: 0,
        milkSold: 0,
      },
      {
        at: 60,
        eggsLaid: 12,
        eggsCollected: 10,
        eggsCooked: 6,
        eggsSold: 4,
        milkProduced: 5,
        milkCollected: 4,
        milkChurned: 2,
        milkSold: 1,
      },
      {
        at: 120,
        eggsLaid: 30,
        eggsCollected: 25,
        eggsCooked: 18,
        eggsSold: 12,
        milkProduced: 9,
        milkCollected: 7,
        milkChurned: 4,
        milkSold: 3,
      },
    ];
    const raw = serialized({
      ...base,
      elapsed: 125,
      stats: {
        ...base.stats,
        eggsLaid: 31,
        eggsCollected: 26,
        eggsCooked: 19,
        eggsSold: 13,
        milkProduced: 10,
        milkCollected: 8,
        milkChurned: 5,
        milkSold: 3,
      },
      statsHistory: history,
    }) as unknown as Record<string, unknown>;
    raw.statsHistory = {
      from: 0,
      base: [0, 0, 0, 0, 0, 0, 0, 0],
      steps: [
        [12, 10, 6, 4, 5, 4, 2, 1],
        [18, 15, 12, 8, 4, 3, 2, 2],
      ],
    };

    expect(parseSavedState(raw).statsHistory).toEqual(history);
  });

  it('expands legacy four-value stat history with zero milk counters', () => {
    const base = createInitialState();
    const raw = serialized({
      ...base,
      elapsed: 120,
      stats: {
        ...base.stats,
        eggsLaid: 30,
        eggsCollected: 25,
        eggsCooked: 18,
        eggsSold: 12,
      },
    }) as unknown as Record<string, unknown>;
    raw.version = 2;
    raw.statsHistory = {
      from: 0,
      base: [0, 0, 0, 0],
      steps: [
        [12, 10, 6, 4],
        [18, 15, 12, 8],
      ],
    };

    expect(parseSavedState(raw).statsHistory).toEqual([
      {
        at: 0,
        eggsLaid: 0,
        eggsCollected: 0,
        eggsCooked: 0,
        eggsSold: 0,
        milkProduced: 0,
        milkCollected: 0,
        milkChurned: 0,
        milkSold: 0,
      },
      {
        at: 60,
        eggsLaid: 12,
        eggsCollected: 10,
        eggsCooked: 6,
        eggsSold: 4,
        milkProduced: 0,
        milkCollected: 0,
        milkChurned: 0,
        milkSold: 0,
      },
      {
        at: 120,
        eggsLaid: 30,
        eggsCollected: 25,
        eggsCooked: 18,
        eggsSold: 12,
        milkProduced: 0,
        milkCollected: 0,
        milkChurned: 0,
        milkSold: 0,
      },
    ]);
  });

  it('starts a fresh history baseline for saves without a history', () => {
    const raw = serialized({
      ...createInitialState(),
      elapsed: 185,
      stats: {
        ...createInitialState().stats,
        eggsLaid: 40,
        eggsCollected: 30,
        eggsCooked: 20,
        eggsSold: 10,
      },
    });
    delete (raw as { statsHistory?: unknown }).statsHistory;

    expect(parseSavedState(raw).statsHistory).toEqual([
      {
        at: 180,
        eggsLaid: 40,
        eggsCollected: 30,
        eggsCooked: 20,
        eggsSold: 10,
        milkProduced: 0,
        milkCollected: 0,
        milkChurned: 0,
        milkSold: 0,
      },
    ]);
  });

  it('discards malformed or impossible stat history back to a baseline', () => {
    const base = createInitialState();
    const loaded = (extra: Record<string, unknown>) =>
      parseSavedState({
        ...serialized(base),
        elapsed: 120,
        stats: {
          ...base.stats,
          eggsLaid: 30,
          eggsCollected: 25,
          eggsCooked: 18,
          eggsSold: 12,
        },
        ...extra,
      }).statsHistory;

    const baseline = [
      {
        at: 120,
        eggsLaid: 30,
        eggsCollected: 25,
        eggsCooked: 18,
        eggsSold: 12,
        milkProduced: 0,
        milkCollected: 0,
        milkChurned: 0,
        milkSold: 0,
      },
    ];
    expect(loaded({ statsHistory: 'nope' })).toEqual(baseline);
    expect(
      loaded({ statsHistory: { from: 0, base: [0, 0], steps: [] } }),
    ).toEqual(baseline);
    expect(
      loaded({ statsHistory: { from: 30, base: [0, 0, 0, 0], steps: [] } }),
    ).toEqual(baseline);
    expect(
      loaded({
        statsHistory: {
          from: 60,
          base: [0, 0, 0, 0],
          steps: [
            [5, 5, 5, 5],
            [5, 5, 5, 5],
          ],
        },
      }),
    ).toEqual(baseline);
    expect(
      loaded({ statsHistory: { from: 0, base: [0, 0, 0, 0], steps: [] } }),
    ).toEqual(baseline);
    expect(
      loaded({
        statsHistory: { from: 60, base: [100, 0, 0, 0], steps: [] },
      }),
    ).toEqual(baseline);
    expect(
      loaded({
        statsHistory: {
          from: 0,
          base: [0, 0, 0, 0],
          steps: [
            [-1, 0, 0, 0],
            [1, 0, 0, 0],
          ],
        },
      }),
    ).toEqual(baseline);
    expect(
      loaded({
        statsHistory: {
          from: 0,
          base: [0, 0, 0, 0],
          steps: Array.from({ length: 61 }, () => [1, 1, 1, 1]),
        },
      }),
    ).toEqual(baseline);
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
      expect(slot.z).toBeLessThanOrEqual(24);
    }
  });

  it('preserves saved truck load across reload and the next arrival', () => {
    const base = serialized(createInitialState());
    const raw = {
      ...base,
      truck: {
        ...base.truck,
        phase: 'loading',
        x: 3.6,
        z: 4.7,
        loadRaw: 12,
        loadCooked: 5,
        phaseTimer: 3,
        loadTimer: 0.5,
        nextArrivalTimer: 60,
      },
    };

    const parsed = parseSavedState(raw);

    expect(parsed.truck.phase).toBe('away');
    expect(parsed.truck.loadRaw).toBe(12);
    expect(parsed.truck.loadCooked).toBe(5);
    expect(parsed.truck.phaseTimer).toBe(0);
    expect(parsed.truck.loadTimer).toBe(0);
    expect(parsed.truck.nextArrivalTimer).toBe(base.truck.nextArrivalTimer);

    // The next arrival must keep the restored bed load so it can be paid out
    // rather than being wiped as transient world state.
    const nextArrival: GameState = {
      ...parsed,
      truck: { ...parsed.truck, nextArrivalTimer: 0 },
    };
    const events: SimulationEvent[] = [];
    for (let i = 0; i < 200; i += 1) {
      updateTruck(nextArrival, 0.05, events);
      if (
        nextArrival.truck.phase !== 'away' &&
        nextArrival.truck.phase !== 'arriving'
      ) {
        break;
      }
    }
    expect(nextArrival.truck.phase).toBe('parked');
    expect(nextArrival.truck.loadRaw).toBe(12);
    expect(nextArrival.truck.loadCooked).toBe(5);
  });

  it('does not re-credit truck load saved after the truck already departed', () => {
    const base = serialized(createInitialState());
    const parsed = parseSavedState({
      ...base,
      truck: {
        ...base.truck,
        phase: 'leaving',
        loadRaw: 12,
        loadCooked: 5,
      },
    });
    expect(parsed.truck.loadRaw).toBe(0);
    expect(parsed.truck.loadCooked).toBe(0);
  });

  it('falls back safely for orders containing unsellable ingredients', () => {
    const base = serialized(createInitialState());
    const front = base.market.customers[0];
    if (!front) {
      throw new Error('expected an initial customer');
    }
    const parsed = parseSavedState({
      ...base,
      market: {
        ...base.market,
        customers: [
          {
            ...front,
            phase: 'waiting',
            demand: 3,
            order: [{ product: 'flour', count: 3, remaining: 2 }],
          },
          {
            ...front,
            id: 2,
            phase: 'waiting',
            demand: 3,
            order: [
              { product: 'milk', count: 2, remaining: 1 },
              { product: 'cheese', count: 1, remaining: 1 },
            ],
          },
        ],
      },
    });

    const sellable = [
      'rawEgg',
      'cookedEgg',
      'bread',
      'milk',
      'cheese',
      'butter',
    ];
    for (const customer of parsed.market.customers) {
      for (const line of customer.order) {
        expect(sellable).toContain(line.product);
      }
    }
    expect(parsed.market.customers[0]?.order).toEqual([
      { product: 'rawEgg', count: 3, remaining: 2 },
    ]);
    expect(parsed.market.customers[1]?.order).toEqual([
      { product: 'milk', count: 2, remaining: 1 },
      { product: 'cheese', count: 1, remaining: 1 },
    ]);
  });

  it('reads lamps, marketing timer and dairy cows with fresh defaults', () => {
    const base = serialized(createInitialState());
    const fresh = parseSavedState(base);
    expect(fresh.lamps).toEqual(Array.from({ length: 8 }, () => false));
    expect(fresh.marketingRemaining).toBe(0);
    expect(fresh.buildings.dairy.cows).toBe(0);

    const raw = {
      ...base,
      lamps: [true, false, true],
      marketingRemaining: 37,
      buildings: {
        ...base.buildings,
        dairy: { ...base.buildings.dairy, cows: 9 },
      },
    };
    const parsed = parseSavedState(raw);
    expect(parsed.lamps).toEqual([
      true,
      false,
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(parsed.marketingRemaining).toBe(37);
    expect(parsed.buildings.dairy.cows).toBe(4);
    expect(parsed.version).toBe(EGG_TOWER_SAVE_VERSION);
  });

  it('migrates a v2 save with coops 2-3, farmhand, corn names and old history to v4', () => {
    const base = serialized(createInitialState());
    const legacy: Record<string, unknown> = {
      ...base,
      version: 2,
      elapsed: 0,
      upgrades: { ...base.upgrades, worker: 2, queue: 4, marketing: 3 },
      automation: {
        ...base.automation,
        autoCollector: true,
        farmhand: true,
      },
      coops: [
        {
          ...base.coops[0],
          unlocked: true,
          hens: 3,
          eggs: 2,
          quotaLevel: 2,
          storageLevel: 2,
        },
        { ...base.coops[0], id: 'coop-2', unlocked: true, hens: 4, eggs: 5 },
        { ...base.coops[0], id: 'coop-3', unlocked: true, hens: 4 },
      ],
      buildings: {
        ...base.buildings,
        silo: { built: false, corn: 9, level: 2, bank: 3 },
        dairy: { ...base.buildings.dairy, built: true, milk: 5, level: 1 },
        cornfield: [{ id: 0, regrowTimer: 12 }],
      },
      kitchen: {
        raw: 2,
        cornmeal: 3,
        cornmealRotten: 1,
        cornmealRotTimer: 40,
        cornbread: 2,
        cornbreadRotten: 1,
        cornbreadRotTimer: 20,
      },
      worker: { ...base.worker, carriedCorn: 4 },
      employees: {
        ...base.employees,
        autoCollector: {
          ...base.employees.autoCollector,
          goal: 'cut-corn',
          carriedCorn: 2,
          cornTarget: 3,
          carriedSpecialty: [{ product: 'cornbread', count: 2 }],
        },
        farmhand: {
          ...base.employees.autoCollector,
          id: 'farmhand',
          x: 0,
          z: 0,
        },
      },
      market: {
        ...base.market,
        stand: {
          raw: 1,
          cornbread: 2,
          cornbreadRotten: 1,
          cornbreadRotTimer: 30,
          milk: 2,
        },
        customers: [
          {
            ...base.market.customers[0],
            order: [{ product: 'cornbread', count: 2, remaining: 2 }],
          },
          {
            ...base.market.customers[0],
            id: 2,
            order: [
              { product: 'cornmeal', count: 1, remaining: 1 },
              { product: 'corn', count: 1, remaining: 1 },
            ],
          },
        ],
      },
      stats: {
        ...base.stats,
        cornHarvested: 14,
        cornbreadBaked: 6,
        milkProduced: 5,
        milkCollected: 3,
        milkChurned: 1,
      },
      statsHistory: {
        from: 0,
        base: [0, 0, 0, 0],
        steps: [],
      },
      truck: {
        ...base.truck,
        phase: 'loading',
        loadRaw: 12,
        loadCooked: 5,
      },
    };

    // Legacy saves do not carry the v4 field names at all; strip the fresh
    // v4 defaults so the fixture matches a real v2 payload.
    const legacyBuildings = legacy.buildings as {
      wheatField?: unknown;
      dairy: Record<string, unknown>;
    };
    const legacyAutoCollector = (
      legacy.employees as { autoCollector: Record<string, unknown> }
    ).autoCollector;
    delete (legacy.stats as Record<string, unknown>).wheatHarvested;
    delete (legacy.stats as Record<string, unknown>).breadBaked;
    delete (legacy.worker as Record<string, unknown>).carriedWheat;
    delete legacyAutoCollector.carriedWheat;
    delete legacyAutoCollector.wheatTarget;
    delete legacyBuildings.wheatField;
    delete legacyBuildings.dairy.cows;
    delete legacy.lamps;
    delete legacy.marketingRemaining;

    const parsed = parseSavedState(legacy);

    expect(parsed.version).toBe(EGG_TOWER_SAVE_VERSION);
    expect(parsed.coops).toHaveLength(1);
    expect(parsed.coops[0]).toMatchObject({
      id: 'coop-1',
      unlocked: true,
      hens: 3,
      eggs: 2,
      quotaLevel: 2,
      storageLevel: 2,
    });
    expect(parsed.automation).toEqual({
      autoCollector: true,
      autoCook: false,
      marketRunner: false,
      autoTrash: false,
      harvester: false,
    });
    expect(parsed.automation).not.toHaveProperty('farmhand');
    expect(parsed.employees).not.toHaveProperty('farmhand');
    expect(parsed.upgrades.worker).toBe(2);
    expect(parsed.upgrades).not.toHaveProperty('queue');
    expect(parsed.upgrades).not.toHaveProperty('marketing');
    expect(parsed.employees.autoCollector).toMatchObject({
      carriedWheat: 2,
      carriedSpecialty: [{ product: 'bread', count: 2 }],
    });
    expect(parsed.worker.carriedWheat).toBe(4);
    expect(parsed.buildings.silo).toMatchObject({
      built: true,
      wheat: 9,
      level: 2,
      bank: 3,
    });
    expect(parsed.buildings.wheatField[0]?.regrowTimer).toBe(12);
    expect(parsed.buildings.dairy.cows).toBe(0);
    expect(parsed.kitchen).toMatchObject({
      flour: 3,
      flourRotten: 1,
      flourRotTimer: 40,
      bread: 2,
      breadRotten: 1,
      breadRotTimer: 20,
    });
    expect(parsed.market.stand).toMatchObject({
      raw: 1,
      bread: 2,
      breadRotten: 1,
      breadRotTimer: 30,
      milk: 2,
    });
    expect(parsed.market.customers[0]?.order).toEqual([
      { product: 'bread', count: 2, remaining: 2 },
    ]);
    expect(parsed.market.customers[1]?.order).toEqual([
      { product: 'rawEgg', count: 1, remaining: 1 },
      { product: 'rawEgg', count: 1, remaining: 1 },
    ]);
    expect(parsed.stats).toMatchObject({
      wheatHarvested: 14,
      breadBaked: 6,
      milkProduced: 5,
      milkCollected: 3,
      milkChurned: 1,
      milkSold: 0,
    });
    expect(parsed.lamps).toEqual(Array.from({ length: 8 }, () => false));
    expect(parsed.marketingRemaining).toBe(0);
    expect(parsed.statsHistory).toEqual([
      {
        at: 0,
        eggsLaid: 0,
        eggsCollected: 0,
        eggsCooked: 0,
        eggsSold: 0,
        milkProduced: 0,
        milkCollected: 0,
        milkChurned: 0,
        milkSold: 0,
      },
    ]);
    expect(parsed.truck.loadRaw).toBe(12);
    expect(parsed.truck.loadCooked).toBe(5);
  });

  it('accepts a v3 save with the same v4-shaped fields', () => {
    const base = serialized(createInitialState());
    const legacy = {
      ...base,
      version: 3,
      coins: 77.25,
      elapsed: 90,
      lamps: [true, false, true, false, false, false, false, true],
      marketingRemaining: 12,
      statsHistory: {
        from: 0,
        base: [0, 0, 0, 0],
        steps: [[3, 2, 1, 1]],
      },
      stats: {
        ...base.stats,
        eggsLaid: 4,
        eggsCollected: 3,
        eggsCooked: 2,
        eggsSold: 1,
      },
      buildings: {
        ...base.buildings,
        dairy: { ...base.buildings.dairy, built: true, cows: 2 },
      },
    };

    const parsed = parseSavedState(legacy);

    expect(parsed.version).toBe(EGG_TOWER_SAVE_VERSION);
    expect(parsed.coins).toBe(77.25);
    expect(parsed.lamps).toEqual([
      true,
      false,
      true,
      false,
      false,
      false,
      false,
      true,
    ]);
    expect(parsed.marketingRemaining).toBe(12);
    expect(parsed.buildings.dairy.cows).toBe(2);
    expect(parsed.statsHistory.at(-1)).toEqual({
      at: 60,
      eggsLaid: 3,
      eggsCollected: 2,
      eggsCooked: 1,
      eggsSold: 1,
      milkProduced: 0,
      milkCollected: 0,
      milkChurned: 0,
      milkSold: 0,
    });
  });

  it('normalizes an unbuilt silo to built with level at least 1', () => {
    const base = serialized(createInitialState());
    const parsed = parseSavedState({
      ...base,
      buildings: {
        ...base.buildings,
        silo: { built: false, wheat: 0, level: 0, bank: 0 },
      },
    });
    expect(parsed.buildings.silo.built).toBe(true);
    expect(parsed.buildings.silo.level).toBe(1);
  });

  it('defaults malformed v2 values safely and survives missing fields', () => {
    const parsed = parseSavedState({ version: 2 });
    expect(parsed.version).toBe(EGG_TOWER_SAVE_VERSION);
    expect(parsed.coops).toHaveLength(1);
    expect(parsed.coops[0]?.unlocked).toBe(true);
    expect(parsed.buildings.silo.built).toBe(true);
    expect(parsed.lamps).toEqual(Array.from({ length: 8 }, () => false));
    expect(parsed.marketingRemaining).toBe(0);
    expect(parsed.buildings.dairy.cows).toBe(0);
    expect(parsed.stats.milkProduced).toBe(0);

    const base = serialized(createInitialState());
    const malformed = parseSavedState({
      ...base,
      version: 2,
      lamps: 'nope',
      marketingRemaining: Number.NaN,
      buildings: {
        ...base.buildings,
        dairy: { ...base.buildings.dairy, cows: -5 },
      },
      stats: { ...base.stats, milkProduced: -1, milkSold: 'x' },
    });
    expect(malformed.lamps).toEqual(Array.from({ length: 8 }, () => false));
    expect(malformed.marketingRemaining).toBe(0);
    expect(malformed.buildings.dairy.cows).toBe(0);
    expect(malformed.stats.milkProduced).toBe(0);
    expect(malformed.stats.milkSold).toBe(0);

    const clamped = parseSavedState({
      ...base,
      version: 2,
      lamps: [true, 'x', true, null, 1, true],
      marketingRemaining: -10,
      buildings: {
        ...base.buildings,
        dairy: { ...base.buildings.dairy, cows: 99 },
      },
    });
    expect(clamped.lamps).toEqual([
      true,
      false,
      true,
      false,
      false,
      true,
      false,
      false,
    ]);
    expect(clamped.marketingRemaining).toBe(0);
    expect(clamped.buildings.dairy.cows).toBe(4);
  });

  it('rejects unsupported save versions before migrating', () => {
    const base = serialized(createInitialState());
    expect(parseSavedState({ ...base, version: 1 })).toEqual(
      createInitialState(),
    );
    expect(parseSavedState({ ...base, version: 5 })).toEqual(
      createInitialState(),
    );
    expect(parseSavedState({ ...base, version: undefined })).toEqual(
      createInitialState(),
    );
  });

  it('rejects unknown save versions to a fresh farm', () => {
    const base = serialized(createInitialState());
    expect(parseSavedState({ ...base, version: 1 })).toEqual(
      createInitialState(),
    );
    expect(parseSavedState({ ...base, version: 5 })).toEqual(
      createInitialState(),
    );
    expect(parseSavedState({ ...base, version: undefined })).toEqual(
      createInitialState(),
    );
  });

  it('migrates a v2 save with three coops, farmhand, corn names and old history', () => {
    const base = serialized(createInitialState());
    const legacy = {
      ...base,
      version: 2,
      elapsed: 0,
      upgrades: { ...base.upgrades, worker: 2, queue: 4, marketing: 3 },
      automation: {
        ...base.automation,
        autoCollector: true,
        farmhand: true,
      },
      coops: [
        {
          ...base.coops[0],
          unlocked: true,
          hens: 3,
          eggs: 2,
          quotaLevel: 2,
          storageLevel: 2,
        },
        { ...base.coops[0], id: 'coop-2', unlocked: true, hens: 4, eggs: 5 },
        { ...base.coops[0], id: 'coop-3', unlocked: true, hens: 4 },
      ],
      lamps: undefined,
      marketingRemaining: undefined,
      buildings: {
        ...base.buildings,
        silo: { built: false, corn: 9, level: 2, bank: 3 },
        dairy: {
          ...base.buildings.dairy,
          built: true,
          cows: undefined,
          milk: 5,
        },
        cornfield: [{ id: 0, regrowTimer: 12 }],
        wheatField: undefined,
      },
      kitchen: {
        raw: 2,
        cornmeal: 3,
        cornmealRotten: 1,
        cornmealRotTimer: 40,
        cornbread: 2,
        cornbreadRotten: 1,
        cornbreadRotTimer: 20,
      },
      worker: { ...base.worker, carriedCorn: 4, carriedWheat: undefined },
      employees: {
        ...base.employees,
        autoCollector: {
          ...base.employees.autoCollector,
          goal: 'cut-corn',
          carriedCorn: 2,
          carriedWheat: undefined,
          cornTarget: 3,
          wheatTarget: undefined,
          carriedSpecialty: [{ product: 'cornbread', count: 2 }],
        },
        farmhand: {
          ...base.employees.autoCollector,
          id: 'farmhand',
          x: 0,
          z: 0,
        },
      },
      market: {
        ...base.market,
        stand: {
          raw: 1,
          cornbread: 2,
          cornbreadRotten: 1,
          cornbreadRotTimer: 30,
          milk: 2,
        },
        customers: [
          {
            ...base.market.customers[0],
            order: [{ product: 'cornbread', count: 2, remaining: 2 }],
          },
          {
            ...base.market.customers[0],
            id: 2,
            order: [
              { product: 'cornmeal', count: 1, remaining: 1 },
              { product: 'corn', count: 1, remaining: 1 },
            ],
          },
        ],
      },
      stats: {
        ...base.stats,
        cornHarvested: 14,
        wheatHarvested: undefined,
        cornbreadBaked: 6,
        breadBaked: undefined,
        milkProduced: 5,
        milkCollected: 3,
        milkChurned: 1,
        milkSold: 0,
      },
      statsHistory: {
        from: 0,
        base: [0, 0, 0, 0],
        steps: [],
      },
      truck: {
        ...base.truck,
        phase: 'loading',
        loadRaw: 12,
        loadCooked: 5,
      },
    };

    const parsed = parseSavedState(legacy);

    expect(parsed.version).toBe(EGG_TOWER_SAVE_VERSION);
    expect(parsed.coops).toHaveLength(1);
    expect(parsed.coops[0]).toMatchObject({
      id: 'coop-1',
      unlocked: true,
      hens: 3,
      eggs: 2,
      quotaLevel: 2,
      storageLevel: 2,
    });
    expect(parsed.automation).toEqual({
      autoCollector: true,
      autoCook: false,
      marketRunner: false,
      autoTrash: false,
      harvester: false,
    });
    expect(parsed.automation).not.toHaveProperty('farmhand');
    expect(parsed.employees).not.toHaveProperty('farmhand');
    expect(parsed.upgrades.worker).toBe(2);
    expect(parsed.upgrades).not.toHaveProperty('queue');
    expect(parsed.upgrades).not.toHaveProperty('marketing');
    expect(parsed.employees.autoCollector).toMatchObject({
      goal: 'idle',
      carriedWheat: 2,
      carriedSpecialty: [{ product: 'bread', count: 2 }],
    });
    expect(parsed.worker.carriedWheat).toBe(4);
    expect(parsed.buildings.silo).toMatchObject({
      built: true,
      wheat: 9,
      level: 2,
      bank: 3,
    });
    expect(parsed.buildings.wheatField[0]?.regrowTimer).toBe(12);
    expect(parsed.buildings.dairy.cows).toBe(0);
    expect(parsed.kitchen).toMatchObject({
      flour: 3,
      flourRotten: 1,
      flourRotTimer: 40,
      bread: 2,
      breadRotten: 1,
      breadRotTimer: 20,
    });
    expect(parsed.market.stand).toMatchObject({
      raw: 1,
      bread: 2,
      breadRotten: 1,
      breadRotTimer: 30,
      milk: 2,
    });
    expect(parsed.market.customers[0]?.order).toEqual([
      { product: 'bread', count: 2, remaining: 2 },
    ]);
    expect(parsed.market.customers[1]?.order).toEqual([
      { product: 'rawEgg', count: 1, remaining: 1 },
      { product: 'rawEgg', count: 1, remaining: 1 },
    ]);
    expect(parsed.stats).toMatchObject({
      wheatHarvested: 14,
      breadBaked: 6,
      milkProduced: 5,
      milkCollected: 3,
      milkChurned: 1,
      milkSold: 0,
    });
    expect(parsed.lamps).toEqual(Array.from({ length: 8 }, () => false));
    expect(parsed.marketingRemaining).toBe(0);
    expect(parsed.statsHistory).toEqual([
      {
        at: 0,
        eggsLaid: 0,
        eggsCollected: 0,
        eggsCooked: 0,
        eggsSold: 0,
        milkProduced: 0,
        milkCollected: 0,
        milkChurned: 0,
        milkSold: 0,
      },
    ]);
    expect(parsed.truck.loadRaw).toBe(12);
    expect(parsed.truck.loadCooked).toBe(5);
  });

  it('accepts a v3 save with v4-shaped fields', () => {
    const base = serialized(createInitialState());
    const legacy = {
      ...base,
      version: 3,
      coins: 77.25,
      elapsed: 90,
      lamps: [true, false, true],
      marketingRemaining: 37,
      buildings: {
        ...base.buildings,
        silo: { ...base.buildings.silo, level: 2 },
        dairy: { ...base.buildings.dairy, built: true, cows: 2 },
      },
    };

    const parsed = parseSavedState(legacy);

    expect(parsed.version).toBe(EGG_TOWER_SAVE_VERSION);
    expect(parsed.coins).toBe(77.25);
    expect(parsed.elapsed).toBe(90);
    expect(parsed.lamps).toEqual([
      true,
      false,
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(parsed.marketingRemaining).toBe(37);
    expect(parsed.buildings.silo.level).toBe(2);
    expect(parsed.buildings.dairy.cows).toBe(2);
  });

  it('normalizes an unbuilt silo to built with a level of at least 1', () => {
    const base = serialized(createInitialState());
    const parsed = parseSavedState({
      ...base,
      version: 2,
      buildings: {
        ...base.buildings,
        silo: { built: false, corn: 2, level: 0, bank: 0 },
      },
    });
    expect(parsed.buildings.silo.built).toBe(true);
    expect(parsed.buildings.silo.level).toBe(1);
    expect(parsed.buildings.silo.wheat).toBe(2);
  });

  it('defaults malformed v2 fields safely without crashing on missing data', () => {
    const empty = parseSavedState({ version: 2 });
    expect(empty.version).toBe(EGG_TOWER_SAVE_VERSION);
    expect(empty.coops).toHaveLength(1);
    expect(empty.coops[0]?.unlocked).toBe(true);
    expect(empty.buildings.silo.built).toBe(true);
    expect(empty.lamps).toEqual(Array.from({ length: 8 }, () => false));
    expect(empty.marketingRemaining).toBe(0);
    expect(empty.buildings.dairy.cows).toBe(0);
    expect(empty.stats.milkProduced).toBe(0);

    const base = serialized(createInitialState());
    const malformed = parseSavedState({
      ...base,
      version: 2,
      lamps: 'invalid',
      marketingRemaining: 'invalid',
      buildings: {
        ...base.buildings,
        dairy: { ...base.buildings.dairy, cows: -9 },
      },
      stats: {
        ...base.stats,
        milkProduced: Number.NaN,
        milkCollected: -4,
        milkChurned: 'x',
      },
    });
    expect(malformed.lamps).toEqual(Array.from({ length: 8 }, () => false));
    expect(malformed.marketingRemaining).toBe(0);
    expect(malformed.buildings.dairy.cows).toBe(0);
    expect(malformed.stats.milkProduced).toBe(0);
    expect(malformed.stats.milkCollected).toBe(0);
    expect(malformed.stats.milkChurned).toBe(0);

    const clamped = parseSavedState({
      ...base,
      version: 2,
      lamps: [true, 'x', true, null, 1, true],
      marketingRemaining: -10,
      buildings: {
        ...base.buildings,
        dairy: { ...base.buildings.dairy, cows: 99 },
      },
    });
    expect(clamped.lamps).toEqual([
      true,
      false,
      true,
      false,
      false,
      true,
      false,
      false,
    ]);
    expect(clamped.marketingRemaining).toBe(0);
    expect(clamped.buildings.dairy.cows).toBe(4);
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
