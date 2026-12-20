import {
  BAKERY_COST,
  BARN_PLOT_COST,
  fireEmployee,
  getDerivedStats,
  getPurchaseStations,
  getSiloCapacity,
  LOAN_OFFERS,
  MAX_STEP_SECONDS,
  PURCHASE_DWELL_SECONDS,
  repayLoan,
  takeLoan,
} from '.';
import { FARM_LAYOUT } from './config';
import { getFrontCustomer } from './sim/sim-customers';
import { createInitialState, stepSimulation } from './sim/simulation';
import type { GameState, Vec2 } from './types';

const IDLE = { move: { x: 0, z: 0 } };

function stepMany(state: GameState, seconds: number): GameState {
  const steps = Math.ceil(seconds / MAX_STEP_SECONDS);
  let current = state;
  for (let i = 0; i < steps; i += 1) {
    current = stepSimulation(current, IDLE, seconds / steps);
  }
  return current;
}

function place(state: GameState, point: Vec2): GameState {
  return {
    ...state,
    worker: {
      ...state.worker,
      x: point.x,
      z: point.z,
      isMoving: false,
      target: null,
    },
  };
}

function withBarn(state: GameState): GameState {
  return {
    ...state,
    buildings: {
      ...state.buildings,
      barnBuilt: true,
      silo: { ...state.buildings.silo, built: true, corn: 20 },
    },
  };
}

function buyStation(state: GameState, id: string): GameState {
  const station = getPurchaseStations(state).find((entry) => entry.id === id);
  if (!station) {
    throw new Error(`missing station ${id}`);
  }
  const rich: GameState = { ...state, coins: station.cost + 100 };
  const bought = stepMany(
    place(rich, { x: station.x, z: station.z }),
    PURCHASE_DWELL_SECONDS + 4,
  );
  return bought;
}

describe('egg tower loan instant repayment', () => {
  it('repays a loan in full immediately and unlocks the data center', () => {
    const state = takeLoan({ ...createInitialState(), coins: 2_000 }, 'small');
    const { state: repaid, paid } = repayLoan(state, 'small');
    expect(paid).toBe(1_000);
    expect(repaid.loans[0]?.remaining).toBe(0);
    expect(repaid.loans[0]?.paid).toBe(LOAN_OFFERS.small.principal);
    expect(repaid.coins).toBe(state.coins - 1_000);
    const tower = getPurchaseStations(repaid).find(
      (s) => s.id === 'data-center',
    );
    expect(tower?.locked).toBe(false);
  });

  it('allows partial repayment up to wallet cash', () => {
    const state = takeLoan({ ...createInitialState(), coins: 0 }, 'small');
    const poor: GameState = { ...state, coins: 150 };
    const { state: paid, paid: amount } = repayLoan(poor, 'small');
    expect(amount).toBe(150);
    expect(paid.loans[0]?.remaining).toBe(850);
    expect(paid.coins).toBe(0);
    // Explicit partial amount.
    const rich: GameState = { ...paid, coins: 500 };
    const partial = repayLoan(rich, 'small', 100);
    expect(partial.paid).toBe(100);
    expect(partial.state.loans[0]?.remaining).toBe(750);
  });
});

describe('egg tower one-at-a-time queue + orders', () => {
  it('serves only the customer standing at slot 0 and makes the next walk up', () => {
    const state = createInitialState();
    const baseCustomer = state.market.customers[0];
    if (!baseCustomer) {
      throw new Error('expected a starting customer');
    }
    const withTwo: GameState = {
      ...state,
      worker: { ...state.worker, carriedRaw: 10 },
      market: {
        ...state.market,
        customers: [
          ...state.market.customers,
          {
            ...baseCustomer,
            id: 2,
            x: FARM_LAYOUT.market.x - 1,
            z: FARM_LAYOUT.market.z + 1,
          },
        ],
      },
    };
    const near = place(withTwo, {
      x: FARM_LAYOUT.market.x,
      z: FARM_LAYOUT.market.z,
    });
    const firstTick = stepSimulation(near, IDLE, MAX_STEP_SECONDS);
    // Only customer 1 served; customer 2 is still at slot 1, not serveable.
    expect(firstTick.stats.customersServed).toBe(1);
    expect(getFrontCustomer(firstTick.market)).toBeNull();
    const next = stepSimulation(
      { ...firstTick, worker: { ...firstTick.worker, carriedRaw: 0 } },
      IDLE,
      MAX_STEP_SECONDS,
    );
    const second = next.market.customers.find((c) => c.id === 2);
    expect(second?.phase).toBe('walking');
    expect(getFrontCustomer(next.market)).toBeNull();

    const arrived = stepMany(
      {
        ...next,
        nextWeaselTimer: 999,
        market: { ...next.market, nextCustomerTimer: 999 },
      },
      2,
    );
    const front = getFrontCustomer(arrived.market);
    expect(front?.id).toBe(2);
  });

  it('builds orders from unlocked products and shows them on customers', () => {
    const withSpecialty: GameState = {
      ...withBarn(createInitialState()),
      upgrades: {
        ...createInitialState().upgrades,
        market: 2,
      },
      buildings: {
        ...withBarn(createInitialState()).buildings,
        bakery: true,
        dairy: { built: true, milk: 0, level: 1, bank: 0, fillTimer: 0 },
      },
    };
    const customer = stepMany(withSpecialty, 4).market.customers.find(
      (c) => c.id > 1,
    );
    expect(customer?.order.map((line) => line.product)).toEqual(
      expect.arrayContaining(['cookedEgg', 'cornbread', 'cheese', 'butter']),
    );
  });

  it('sells specialty products from the stand for a matching order', () => {
    const state = withBarn(createInitialState());
    const order = [
      { product: 'cornbread' as const, count: 1, remaining: 1 },
      { product: 'rawEgg' as const, count: 1, remaining: 1 },
    ];
    const setup: GameState = {
      ...state,
      worker: { ...state.worker, carriedRaw: 2 },
      market: {
        ...state.market,
        customers: state.market.customers.map((c) => ({
          ...c,
          order,
          remaining: 2,
        })),
        stand: { ...state.market.stand, cornbread: 1 },
      },
    };
    const next = stepSimulation(
      place(setup, { x: FARM_LAYOUT.market.x, z: FARM_LAYOUT.market.z }),
      IDLE,
      MAX_STEP_SECONDS,
    );
    expect(next.stats.customersServed).toBe(1);
    expect(next.market.stand.cornbread).toBe(0);
  });
});

describe('egg tower buildings, corn and feeding', () => {
  it('offers the barn plot, scythe and silo upgrade from the start and buys the barn', () => {
    const state = createInitialState();
    expect(state.buildings.barnBuilt).toBe(false);
    const stations = getPurchaseStations(state).map((s) => s.id);
    expect(stations).toContain('barn-plot');
    expect(stations).toContain('tool-scythe');
    expect(stations).toContain('silo');
    expect(stations).toContain('upgrade-kitchen');
    expect(stations).not.toContain('upgrade-marketing');
    expect(stations).not.toContain('upgrade-bakery');
    expect(stations).not.toContain('upgrade-dairy');
    expect(stations).not.toContain('bakery');
    const bought = buyStation(state, 'barn-plot');
    expect(bought.buildings.barnBuilt).toBe(true);
    expect(getPurchaseStations(bought).map((s) => s.id)).not.toContain(
      'barn-plot',
    );
    expect(BARN_PLOT_COST).toBeGreaterThan(0);
  });

  it('requires the scythe to cut corn and stacks cobs on the worker', () => {
    const state = withBarn(createInitialState());
    const clump = state.buildings.cornfield[0];
    if (!clump) {
      throw new Error('expected a corn clump');
    }
    const atClump = place(state, { x: clump.x, z: clump.z });
    const withoutScythe = stepSimulation(atClump, IDLE, MAX_STEP_SECONDS);
    expect(withoutScythe.worker.carriedCorn).toBe(0);

    const withScythe: GameState = {
      ...atClump,
      buildings: { ...atClump.buildings, scythe: true },
    };
    const cut = stepSimulation(withScythe, IDLE, MAX_STEP_SECONDS);
    expect(cut.worker.carriedCorn).toBeGreaterThan(0);
    expect(cut.buildings.cornfield[0]?.regrowTimer).toBeGreaterThan(0);
  });

  it('deposits corn in the silo and consumes corn as coops lay', () => {
    const base = withBarn(createInitialState());
    const siloBuilt: GameState = {
      ...base,
      worker: { ...base.worker, carriedCorn: 3 },
      buildings: {
        ...base.buildings,
        silo: { built: true, corn: 0, level: 1, bank: 0 },
      },
    };
    const deposited = stepSimulation(
      place(siloBuilt, { x: FARM_LAYOUT.silo.x, z: FARM_LAYOUT.silo.z + 1 }),
      IDLE,
      MAX_STEP_SECONDS,
    );
    expect(deposited.buildings.silo.corn).toBe(3);
    expect(deposited.worker.carriedCorn).toBe(0);
    const laid = stepMany(deposited, 8);
    expect(laid.buildings.silo.corn).toBeLessThan(3);
    expect(laid.stats.eggsLaid).toBeGreaterThan(0);
  });

  it('starts with a pre-built level-1 silo and upgrades capacity from its pad', () => {
    const state = withBarn(createInitialState());
    expect(state.buildings.silo.built).toBe(true);
    expect(state.buildings.silo.level).toBe(1);
    const before = getSiloCapacity(state.buildings.silo.level);
    const bought = buyStation(state, 'silo');
    expect(bought.buildings.silo.built).toBe(true);
    expect(bought.buildings.silo.level).toBeGreaterThan(1);
    expect(getSiloCapacity(bought.buildings.silo.level)).toBeGreaterThan(
      before,
    );
  });
});

describe('egg tower bakery and dairy', () => {
  it('bakes cornbread from cornmeal and raw eggs when the bakery exists', () => {
    const base = withBarn(createInitialState());
    const bakery: GameState = {
      ...base,
      buildings: {
        ...base.buildings,
        bakery: true,
        silo: { ...base.buildings.silo, built: true, corn: 5 },
      },
      kitchen: { ...base.kitchen, raw: 2, cornmeal: 2, cornbread: 0 },
      worker: {
        ...base.worker,
        x: FARM_LAYOUT.kitchen.x + 2.3,
        z: FARM_LAYOUT.kitchen.z + 0.25,
      },
    };
    const next = stepMany(bakery, 12);
    expect(next.stats.cornbreadBaked).toBeGreaterThan(0);
    expect(next.kitchen.cornbread).toBeGreaterThan(0);
  });

  it('fills dairy milk and churns cheese and butter in the barn', () => {
    const base = withBarn(createInitialState());
    const dairy: GameState = {
      ...base,
      buildings: {
        ...base.buildings,
        dairy: { built: true, milk: 0, level: 1, bank: 0, fillTimer: 0 },
      },
      kitchen: { ...base.kitchen, milk: 4, raw: 0 },
      worker: {
        ...base.worker,
        x: FARM_LAYOUT.kitchen.x + 2.3,
        z: FARM_LAYOUT.kitchen.z + 0.25,
      },
    };
    const withMilk = stepMany(dairy, 10);
    expect(withMilk.buildings.dairy.milk).toBeGreaterThan(0);
    expect(
      withMilk.stats.cheeseMade + withMilk.stats.butterMade,
    ).toBeGreaterThan(0);
    expect(BAKERY_COST).toBeGreaterThan(0);
  });
});

describe('egg tower hand-picking, harvester and new upgrades', () => {
  it('hand-picks one corn per hold without a scythe while the scythe stays instant', () => {
    const state = createInitialState();
    const clump = state.buildings.cornfield[0];
    if (!clump) throw new Error('expected a corn clump');
    const atClump = place(state, { x: clump.x, z: clump.z });
    const early = stepMany(atClump, 1.5);
    expect(early.worker.carriedCorn).toBe(0);
    const picked = stepMany(atClump, 3);
    expect(picked.worker.carriedCorn).toBe(1);
    expect(picked.buildings.cornfield[0]?.regrowTimer).toBeGreaterThan(0);
    // Walking away resets the hold timer before a cob is picked.
    const movedAway = stepMany(atClump, 1);
    expect(movedAway.worker.carriedCorn).toBe(0);
    const reset = place(movedAway, {
      x: clump.x,
      z: clump.z + 5,
    });
    const returned = stepMany(reset, 0.5);
    expect(returned.worker.handPickTimer).toBeLessThan(1);
    const scythe: GameState = {
      ...atClump,
      buildings: { ...atClump.buildings, scythe: true },
    };
    expect(
      stepSimulation(scythe, IDLE, MAX_STEP_SECONDS).worker.carriedCorn,
    ).toBe(2);
  });

  it('hires the harvester from its pad and harvests every ripe clump into the silo', () => {
    const base = createInitialState();
    const rich: GameState = {
      ...base,
      coins: 500,
      stats: { ...base.stats, cornHarvested: 12 },
      buildings: {
        ...base.buildings,
        scythe: true,
        silo: { ...base.buildings.silo, built: true, corn: 0 },
        cornfield: base.buildings.cornfield.map((entry) => ({
          ...entry,
          regrowTimer: 0,
        })),
      },
    };
    const pad = getPurchaseStations(rich).find(
      (station) => station.id === 'automation-harvester',
    );
    if (!pad) throw new Error('expected harvester pad');
    expect(pad.locked).toBe(false);
    const hired = stepMany(
      place(rich, { x: pad.x, z: pad.z }),
      PURCHASE_DWELL_SECONDS + 6,
    );
    expect(hired.automation.harvester).toBe(true);
    const working: GameState = {
      ...hired,
      worker: { ...hired.worker, x: 0.5, z: 8.5 },
    };
    const after = stepMany(working, 20);
    expect(after.stats.cornHarvested).toBeGreaterThan(12);
    expect(after.buildings.silo.corn).toBeGreaterThan(0);
    // Once the field is clear the harvester idles instead of walking forever.
    const cleared: GameState = {
      ...after,
      buildings: {
        ...after.buildings,
        cornfield: after.buildings.cornfield.map((entry) => ({
          ...entry,
          regrowTimer: 999,
        })),
      },
      employees: {
        ...after.employees,
        harvester: {
          ...after.employees.harvester,
          goal: 'idle',
          path: [],
          carriedCorn: 0,
        },
      },
    };
    const idle = stepMany(cleared, 2);
    expect(idle.employees.harvester.path).toEqual([]);
  });

  it('returns carried corn to the silo when the harvester is fired', () => {
    const state = createInitialState();
    const loaded: GameState = {
      ...state,
      automation: { ...state.automation, harvester: true },
      employees: {
        ...state.employees,
        harvester: { ...state.employees.harvester, carriedCorn: 5 },
      },
    };
    const fired = fireEmployee(loaded, 'harvester');
    expect(fired.automation.harvester).toBe(false);
    expect(fired.employees.harvester.carriedCorn).toBe(0);
    expect(fired.buildings.silo.corn).toBe(5);
  });

  it('unlocks new upgrade pads only when their building exists', () => {
    const state = createInitialState();
    const ids = getPurchaseStations(state).map((station) => station.id);
    expect(ids).toContain('upgrade-coldCellar');
    expect(ids).toContain('upgrade-irrigation');
    expect(ids).toContain('upgrade-guardDog');
    expect(ids).not.toContain('upgrade-marketing');
    expect(ids).not.toContain('upgrade-bakery');
    expect(ids).not.toContain('upgrade-dairy');
    const built: GameState = {
      ...state,
      buildings: {
        ...state.buildings,
        barnBuilt: true,
        bakery: true,
        dairy: { ...state.buildings.dairy, built: true },
      },
    };
    const builtIds = getPurchaseStations(built).map((station) => station.id);
    expect(builtIds).toContain('upgrade-marketing');
    expect(builtIds).toContain('upgrade-bakery');
    expect(builtIds).toContain('upgrade-dairy');
  });

  it('scales rot, corn, weasels, marketing and specialty batches from the new upgrades', () => {
    const base = getDerivedStats(createInitialState().upgrades);
    const upgraded = getDerivedStats({
      ...createInitialState().upgrades,
      coldCellar: 3,
      irrigation: 3,
      guardDog: 3,
      marketing: 3,
      bakery: 3,
      dairy: 3,
    });
    expect(upgraded.rotMultiplier).toBeLessThan(base.rotMultiplier);
    expect(upgraded.cornRegrowSeconds).toBeLessThan(base.cornRegrowSeconds);
    expect(upgraded.cornYield).toBeGreaterThan(base.cornYield);
    expect(upgraded.handPickSeconds).toBeLessThan(base.handPickSeconds);
    expect(upgraded.weaselIntervalMultiplier).toBeGreaterThan(
      base.weaselIntervalMultiplier,
    );
    expect(upgraded.weaselProtectedHens).toBeGreaterThan(
      base.weaselProtectedHens,
    );
    expect(upgraded.starChance).toBeGreaterThan(base.starChance);
    expect(upgraded.marketingOrderBonus).toBeGreaterThan(
      base.marketingOrderBonus,
    );
    expect(upgraded.bakeDuration).toBeLessThan(base.bakeDuration);
    expect(upgraded.churnDuration).toBeLessThan(base.churnDuration);
    expect(upgraded.bakeryBatch).toBeGreaterThan(0);
    expect(upgraded.dairyBatch).toBeGreaterThan(0);
  });

  it('slows coop rot with the cold cellar upgrade', () => {
    const state = createInitialState();
    const withEgg: GameState = {
      ...state,
      nextWeaselTimer: 9999,
      coops: state.coops.map((coop, index) =>
        index === 0
          ? { ...coop, hens: 0, eggs: 2, rotten: 0, rotTimer: 0 }
          : coop,
      ),
    };
    const plain = stepMany(withEgg, 130);
    const cellar = stepMany(
      {
        ...withEgg,
        upgrades: { ...withEgg.upgrades, coldCellar: 3 },
      },
      130,
    );
    expect(cellar.coops[0]?.rotten).toBeLessThan(plain.coops[0]?.rotten ?? 0);
  });

  it('bakes cornbread in bigger batches with the bakery upgrade', () => {
    const state = createInitialState();
    const base: GameState = {
      ...state,
      nextWeaselTimer: 9999,
      worker: {
        ...state.worker,
        x: FARM_LAYOUT.kitchen.x + 1.2,
        z: FARM_LAYOUT.kitchen.z,
      },
      coops: state.coops.map((coop, index) =>
        index === 0 ? { ...coop, hens: 0 } : coop,
      ),
      buildings: {
        ...state.buildings,
        barnBuilt: true,
        bakery: true,
        silo: { ...state.buildings.silo, built: true, corn: 50 },
      },
      kitchen: {
        ...state.kitchen,
        raw: 6,
        cornmeal: 6,
        cornbread: 0,
      },
    };
    const plain = stepMany(base, 10);
    const upgraded = stepMany(
      {
        ...base,
        upgrades: { ...base.upgrades, bakery: 3 },
      },
      10,
    );
    expect(upgraded.kitchen.cornbread).toBeGreaterThan(0);
    expect(upgraded.kitchen.cornbread).toBeGreaterThan(plain.kitchen.cornbread);
  });
});
