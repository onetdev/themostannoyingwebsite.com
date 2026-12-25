import {
  EGG_TOWER_SAVE_VERSION,
  getTrashCapacity,
  HALF_DAY_SECONDS,
  TOTAL_GOALS,
  TRASH_MAX_LEVEL,
} from './config';
import {
  WHEAT_CLUMP_TILE_COLS,
  WHEAT_CLUMP_TILE_ROWS,
} from './layout/tile-map';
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
    expect(parseSavedState({ version: 5, coins: 1000 })).toEqual(
      createInitialState(),
    );
    expect(parseSavedState({ coins: 1000 })).toEqual(createInitialState());
  });

  it('round-trips a saved game state including loans and accounting', () => {
    const base = createInitialState();
    const state = {
      ...base,
      coins: 42.5,
      elapsed: 12.5,
      worker: { ...base.worker, x: 1.5, z: -2.5, facing: 0.4 },
      upgrades: { ...base.upgrades, kitchen: 3, coop: 2 },
      loans: [
        {
          id: 'medium' as const,
          remaining: 2_800,
          paid: 200,
          milestonesReached: 0,
        },
      ],
      accounting: {
        payrollUnpaid: true,
        negativeStreak: 1,
        incomeToday: 18.5,
        expenseToday: 7,
      },
      timeOfDay: 0.6,
      day: 4,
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
    expect(loaded.timeOfDay).toBe(0.6);
    expect(loaded.day).toBe(4);
    // World positions are re-seeded for the tile-grid map; progress persists.
    expect(loaded.worker).toMatchObject({
      facing: 0.4,
      x: base.worker.x,
      z: base.worker.z,
    });
    expect(loaded.upgrades).toEqual(state.upgrades);
    expect(loaded.loans).toEqual(state.loans);
    expect(loaded.accounting).toEqual(state.accounting);
    expect(loaded.stats).toEqual(state.stats);
  });

  it('persists the claimed goal count and defaults missing or invalid values', () => {
    const base = createInitialState();
    const claimed = parseSavedState(serialized({ ...base, goalsCompleted: 3 }));
    expect(claimed.goalsCompleted).toBe(3);

    const raw = serialized(base) as unknown as Record<string, unknown>;
    delete raw.goalsCompleted;
    expect(parseSavedState(raw).goalsCompleted).toBe(0);

    expect(
      parseSavedState(serialized({ ...base, goalsCompleted: 999 }))
        .goalsCompleted,
    ).toBe(TOTAL_GOALS);
    expect(
      parseSavedState(serialized({ ...base, goalsCompleted: -4 }))
        .goalsCompleted,
    ).toBe(0);
    expect(
      parseSavedState(serialized({ ...base, goalsCompleted: 'lots' }))
        .goalsCompleted,
    ).toBe(0);
  });

  it('restores the single coop state, banks, employees and purchase banks', () => {
    const state = createInitialState();
    const raw = serialized(state) as unknown as Record<string, unknown> & {
      coops: { [key: string]: unknown }[];
      buildings: Record<string, unknown>;
      kitchen: Record<string, unknown>;
      market: Record<string, unknown> & { stand: Record<string, unknown> };
      automation: Record<string, unknown>;
      employees: Record<string, Record<string, unknown>>;
      purchaseBanks: Record<string, number>;
    };
    raw.coops[0] = {
      ...raw.coops[0],
      unlocked: true,
      hens: 99,
      bank: 123.45,
    };
    raw.buildings.chickenArea = true;
    raw.buildings.eggStorage1 = true;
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
      'upgrade-kitchen': 40,
      'automation-autoCook': 150,
      bogus: -5,
    };

    const parsed = parseSavedState(raw);

    expect(parsed.coops).toHaveLength(1);
    expect(parsed.coops[0]?.unlocked).toBe(true);
    // Hens clamp to the coop upgrade capacity (level 1 = 4).
    expect(parsed.coops[0]?.hens).toBe(4);
    expect(parsed.coops[0]?.bank).toBe(123.45);
    // Eggs clamp to the storage-tier capacity (egg-storage-1 = 12).
    expect(parsed.kitchen.raw).toBeLessThanOrEqual(8);
    expect(parsed.kitchen.cooked).toBeLessThanOrEqual(8);
    expect(
      parsed.market.stand.raw + parsed.market.stand.cooked,
    ).toBeLessThanOrEqual(6);
    expect(parsed.employees.autoCollector).toMatchObject({
      goal: 'idle',
      targetCoop: 0,
      carriedRaw: 2,
      x: state.employees.autoCollector.x,
      z: state.employees.autoCollector.z,
    });
    expect(parsed.employees.autoCollector.path).toEqual([]);
    expect(parsed.purchaseBanks).toEqual({
      'upgrade-kitchen': 40,
      'automation-autoCook': 150,
    });
  });

  it('keeps a saved coop locked when the chicken area was never bought', () => {
    const state = createInitialState();
    const raw = serialized(state) as unknown as Record<string, unknown> & {
      coops: { [key: string]: unknown }[];
    };
    raw.coops[0] = { ...raw.coops[0], unlocked: true, hens: 3, eggs: 2 };

    const parsed = parseSavedState(raw);

    expect(parsed.buildings.chickenArea).toBe(false);
    expect(parsed.coops[0]?.unlocked).toBe(false);
    expect(parsed.coops[0]?.hens).toBe(3);
  });

  it('restores a valid cheat time override and drops invalid ones', () => {
    const base = createInitialState();
    const raw = serialized(base) as unknown as Record<string, unknown> & {
      cheats: Record<string, unknown>;
    };
    raw.cheats.timeOverride = 'midnight';
    expect(parseSavedState(raw).cheats.timeOverride).toBe('midnight');
    raw.cheats.timeOverride = 'noon';
    expect(parseSavedState(raw).cheats.timeOverride).toBe('noon');
    raw.cheats.timeOverride = 'mars';
    expect(parseSavedState(raw).cheats.timeOverride).toBeNull();
    delete raw.cheats.timeOverride;
    expect(parseSavedState(raw).cheats.timeOverride).toBeNull();
  });

  it('restores the wireframe cheat flag and defaults it when absent', () => {
    const base = createInitialState();
    const raw = serialized(base) as unknown as Record<string, unknown> & {
      cheats: Record<string, unknown>;
    };
    raw.cheats.wireframe = true;
    expect(parseSavedState(raw).cheats.wireframe).toBe(true);
    raw.cheats.wireframe = 'yes';
    expect(parseSavedState(raw).cheats.wireframe).toBe(false);
    delete raw.cheats.wireframe;
    expect(parseSavedState(raw).cheats.wireframe).toBe(false);
  });

  it('sanitizes malformed numbers and upgrade levels', () => {
    const initial = createInitialState();
    const parsed = parseSavedState({
      version: EGG_TOWER_SAVE_VERSION,
      coins: -50,
      upgrades: { kitchen: 3, coop: 'x', silo: 0 },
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
    // Without a chicken area the coop stocks stay at their defaults; rot
    // timers still clamp to the rot window.
    expect(parsed.coops[0]?.rotTimer).toBeLessThanOrEqual(120);
    expect(parsed.kitchen.rawRotten).toBeLessThanOrEqual(8);
    expect(
      parsed.market.stand.rawRotten + parsed.market.stand.cookedRotten,
    ).toBeLessThanOrEqual(6);
    expect(parsed.explosions).toEqual([{ id: 3, x: 1, z: 2, startedAt: 5 }]);
    expect(parsed.stats.eggsRotten).toBe(4);
    expect(parsed.stats.eggsTrashed).toBe(2);
  });

  it('round-trips the island seed and regenerates the 140 wheat clumps', () => {
    const base = serialized(createInitialState(0x1234abcd));
    expect(base.islandSeed).toBe(0x1234abcd);
    expect(base.buildings.wheatField).toHaveLength(140);
    expect(parseSavedState(base).islandSeed).toBe(0x1234abcd);
    // The 28×5 field has one harvestable clump per tile.
    expect(parseSavedState(base).buildings.wheatField).toHaveLength(140);
    // Missing or invalid seeds fall back to the deterministic default layout.
    const noSeed = { ...base } as Record<string, unknown>;
    delete noSeed.islandSeed;
    expect(parseSavedState(noSeed).islandSeed).toBe(
      createInitialState().islandSeed,
    );
    expect(parseSavedState({ ...base, islandSeed: -5 }).islandSeed).toBe(
      createInitialState().islandSeed,
    );
    // Old saves with the previous 34-clump field regenerate as fresh clumps.
    const oldField = parseSavedState({
      ...base,
      buildings: {
        ...base.buildings,
        wheatField: base.buildings.wheatField
          .slice(0, 34)
          .map((clump) => ({ ...clump, regrowTimer: 12 })),
      },
    });
    expect(oldField.buildings.wheatField).toHaveLength(140);
    expect(
      oldField.buildings.wheatField.every((clump) => clump.regrowTimer === 0),
    ).toBe(true);
  });

  it('gives every wheat field tile its own clump at the dressed plant position', () => {
    const state = createInitialState();
    const clumps = state.buildings.wheatField;
    expect(clumps).toHaveLength(
      WHEAT_CLUMP_TILE_ROWS.length * WHEAT_CLUMP_TILE_COLS.length,
    );
    expect(clumps).toHaveLength(140);
    const tiles = new Set(
      clumps.map((clump) => `${Math.floor(clump.x)},${Math.floor(clump.z)}`),
    );
    expect(tiles.size).toBe(140);
    // The field is 5 rows deep at the north edge and spans the full 28 width.
    const rows = new Set(clumps.map((clump) => Math.floor(clump.z)));
    expect([...rows].sort((a, b) => a - b)).toEqual([-10, -9, -8, -7, -6]);
    const cols = new Set(clumps.map((clump) => Math.floor(clump.x)));
    expect(cols.size).toBe(28);
  });

  it('keeps the pre-built silo built at a level of at least 1', () => {
    const base = serialized(createInitialState());
    const parsed = parseSavedState({
      ...base,
      buildings: {
        ...base.buildings,
        silo: { built: false, wheat: 4, level: 1, bank: 7 },
      },
    });
    expect(parsed.buildings.silo.built).toBe(true);
    expect(parsed.buildings.silo.level).toBe(1);
    expect(parsed.buildings.silo.wheat).toBe(4);
  });

  it('restores the new v6 buildings, trash, cooldown and automation fields', () => {
    const base = serialized(createInitialState());
    const raw = {
      ...base,
      requestTruckCooldown: 12.5,
      automation: {
        ...base.automation,
        feeder: true,
        cat: true,
        harvester: true,
      },
      buildings: {
        ...base.buildings,
        barnBuilt: true,
        coldCellar: true,
        wellBuilt: true,
        dogHouseBuilt: true,
        pierBuilt: true,
        eggStorage1: true,
        breadStorage2: true,
        milkStorage1: true,
        trash: { level: 2, units: 99 },
      },
      upgrades: {
        ...base.upgrades,
        trash: 2,
        harvester: 2,
        coop: 3,
      },
    };

    const parsed = parseSavedState(raw);

    expect(parsed.requestTruckCooldown).toBe(12.5);
    expect(parsed.buildings.coldCellar).toBe(true);
    expect(parsed.buildings.wellBuilt).toBe(true);
    expect(parsed.buildings.dogHouseBuilt).toBe(true);
    expect(parsed.buildings.pierBuilt).toBe(true);
    expect(parsed.buildings.eggStorage1).toBe(true);
    expect(parsed.buildings.breadStorage2).toBe(true);
    expect(parsed.buildings.milkStorage1).toBe(true);
    expect(parsed.buildings.trash.level).toBe(2);
    // Units clamp to the upgrade-track capacity, not the stale bin level.
    expect(parsed.buildings.trash.units).toBe(getTrashCapacity(2));
    expect(parsed.automation.feeder).toBe(true);
    expect(parsed.automation.cat).toBe(true);
    expect(parsed.automation.harvester).toBe(true);
    expect(parsed.upgrades.trash).toBe(2);
    expect(parsed.upgrades.harvester).toBe(2);
    expect(parsed.upgrades.coop).toBe(3);
  });

  it('restores the pond stock flags and feeding cooldown with safe defaults', () => {
    const base = serialized(createInitialState());
    const parsed = parseSavedState({
      ...base,
      pondFeed: { elapsed: 0.4, cooldown: 999 },
      buildings: {
        ...base.buildings,
        pondDuck: true,
        pondFish: true,
      },
    });
    expect(parsed.buildings.pondDuck).toBe(true);
    expect(parsed.buildings.pondFish).toBe(true);
    expect(parsed.pondFeed.elapsed).toBe(0.4);
    // The cooldown clamps to its configured maximum.
    expect(parsed.pondFeed.cooldown).toBeLessThanOrEqual(3);

    // Older saves have neither field; both default to "not stocked / ready".
    const legacy = parseSavedState({ ...base, pondFeed: undefined });
    expect(legacy.pondFeed).toEqual({ elapsed: 0, cooldown: 0 });
    expect(legacy.buildings.pondDuck).toBe(false);
    expect(legacy.buildings.pondFish).toBe(false);
  });

  it('defaults missing v6 buildings fields to the fresh farm values', () => {
    const base = serialized(createInitialState());
    const parsed = parseSavedState({
      ...base,
      buildings: { barnBuilt: true },
    });
    expect(parsed.buildings.barnBuilt).toBe(true);
    expect(parsed.buildings.coldCellar).toBe(false);
    expect(parsed.buildings.wellBuilt).toBe(false);
    expect(parsed.buildings.dogHouseBuilt).toBe(false);
    expect(parsed.buildings.pierBuilt).toBe(false);
    expect(parsed.buildings.pondDuck).toBe(false);
    expect(parsed.buildings.pondFish).toBe(false);
    expect(parsed.buildings.eggStorage1).toBe(false);
    expect(parsed.buildings.eggStorage2).toBe(false);
    expect(parsed.buildings.trash).toEqual({ level: 1, units: 0 });
    expect(parsed.requestTruckCooldown).toBe(0);
  });

  it('clamps trash units and level to the valid range', () => {
    const base = serialized(createInitialState());
    const parsed = parseSavedState({
      ...base,
      buildings: {
        ...base.buildings,
        trash: { level: 99, units: -3 },
      },
    });
    expect(parsed.buildings.trash.level).toBe(TRASH_MAX_LEVEL);
    expect(parsed.buildings.trash.units).toBe(0);
  });

  it('clamps the request-truck cooldown to a half day', () => {
    const base = serialized(createInitialState());
    const parsed = parseSavedState({
      ...base,
      requestTruckCooldown: 999,
    });
    expect(parsed.requestTruckCooldown).toBe(HALF_DAY_SECONDS);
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
      purchaseDwell: { stationId: 'upgrade-kitchen', elapsed: 2 },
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
        dairy: { ...base.buildings.dairy, built: true, cows: 9 },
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

  it('rejects a legacy v2 save instead of migrating it', () => {
    const base = serialized(createInitialState());
    const legacy = {
      ...base,
      version: 2,
      coins: 77.25,
      elapsed: 90,
      coops: [{ ...base.coops[0], unlocked: true, hens: 3, eggs: 2 }],
      lamps: [true, false, true],
      marketingRemaining: 37,
    };

    const parsed = parseSavedState(legacy);

    expect(parsed).toEqual(createInitialState());
  });

  it('restores the data-center level from the dataCenterLevel key', () => {
    const base = serialized(createInitialState());
    const parsed = parseSavedState({
      ...base,
      dataCenterLevel: 3,
    });
    expect(parsed.dataCenterLevel).toBe(3);
    // The legacy skyscraperLevel key is no longer read in v6.
    const { dataCenterLevel: _ignored, ...legacyBase } = base;
    const legacy = { ...legacyBase, skyscraperLevel: 3 };
    expect(parseSavedState(legacy).dataCenterLevel).toBe(0);
  });
});
