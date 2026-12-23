import {
  BAKERY_COST,
  BARN_PLOT_COST,
  fireEmployee,
  type GameState,
  getDerivedStats,
  getDerivedStatsForState,
  getPurchaseStations,
  getSiloCapacity,
  LOAN_OFFERS,
  MAX_STEP_SECONDS,
  PURCHASE_DWELL_SECONDS,
  repayLoan,
  takeLoan,
} from '.';
import { FARM_LAYOUT } from './config';
import { getFrontCustomer, orderProductsForState } from './sim/sim-customers';
import { createInitialState, stepSimulation } from './sim/simulation';
import {
  buyStation,
  IDLE_INPUT as IDLE,
  place,
  stepMany,
  withBarn,
  withChickenArea,
} from './test-helpers';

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
      },
      buildings: {
        ...withBarn(createInitialState()).buildings,
        bakery: true,
        dairy: {
          ...withBarn(createInitialState()).buildings.dairy,
          built: true,
          cows: 1,
          milk: 0,
        },
        milkStorage1: true,
      },
    };
    // The order pool follows the farm's buildings; each customer then picks
    // a subset of lines, so assert the pool rather than one customer's order.
    expect(orderProductsForState(withSpecialty)).toEqual(
      expect.arrayContaining([
        'cookedEgg',
        'bread',
        'milk',
        'cheese',
        'butter',
      ]),
    );
    const customer = stepMany(withSpecialty, 4).market.customers.find(
      (c) => c.id > 1,
    );
    expect(customer?.order.length).toBeGreaterThan(0);
  });

  it('sells specialty products from the stand for a matching order', () => {
    const state = withBarn(createInitialState());
    const order = [
      { product: 'bread' as const, count: 1, remaining: 1 },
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
        stand: { ...state.market.stand, bread: 1 },
      },
    };
    const next = stepSimulation(
      place(setup, { x: FARM_LAYOUT.market.x, z: FARM_LAYOUT.market.z }),
      IDLE,
      MAX_STEP_SECONDS,
    );
    expect(next.stats.customersServed).toBe(1);
    expect(next.market.stand.bread).toBe(0);
  });
});

describe('egg tower buildings, wheat and feeding', () => {
  it('offers the barn plot, scythe and silo upgrade from the start and buys the barn', () => {
    const state = createInitialState();
    expect(state.buildings.barnBuilt).toBe(false);
    const stations = getPurchaseStations(state).map((s) => s.id);
    expect(stations).toContain('barn-plot');
    expect(stations).toContain('scythe');
    expect(stations).toContain('silo');
    expect(stations).not.toContain('upgrade-kitchen');
    expect(stations).not.toContain('bakery');
    const bought = buyStation(state, 'barn-plot');
    expect(bought.buildings.barnBuilt).toBe(true);
    expect(getPurchaseStations(bought).map((s) => s.id)).not.toContain(
      'barn-plot',
    );
    expect(BARN_PLOT_COST).toBeGreaterThan(0);
  });

  it('requires the scythe to cut wheat and stacks sheaves on the worker', () => {
    const state = withBarn(createInitialState());
    const clump = state.buildings.wheatField[0];
    if (!clump) {
      throw new Error('expected a wheat clump');
    }
    const atClump = place(state, { x: clump.x, z: clump.z });
    const withoutScythe = stepSimulation(atClump, IDLE, MAX_STEP_SECONDS);
    expect(withoutScythe.worker.carriedWheat).toBe(0);

    const withScythe: GameState = {
      ...atClump,
      buildings: { ...atClump.buildings, scythe: true },
    };
    const cut = stepSimulation(withScythe, IDLE, MAX_STEP_SECONDS);
    expect(cut.worker.carriedWheat).toBeGreaterThan(0);
    expect(cut.buildings.wheatField[0]?.regrowTimer).toBeGreaterThan(0);
  });

  it('deposits wheat in the silo and consumes wheat as coops lay', () => {
    const base = withBarn(createInitialState());
    const siloBuilt: GameState = {
      ...base,
      worker: { ...base.worker, carriedWheat: 3 },
      buildings: {
        ...base.buildings,
        silo: { built: true, wheat: 0, level: 1, bank: 0 },
      },
    };
    const deposited = stepSimulation(
      place(siloBuilt, { x: FARM_LAYOUT.silo.x, z: FARM_LAYOUT.silo.z + 1 }),
      IDLE,
      MAX_STEP_SECONDS,
    );
    expect(deposited.buildings.silo.wheat).toBe(3);
    expect(deposited.worker.carriedWheat).toBe(0);
    const laid = stepMany(deposited, 50);
    expect(laid.buildings.silo.wheat).toBeLessThan(3);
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
  it('bakes bread from flour and raw eggs when the bakery exists', () => {
    const base = withBarn(createInitialState());
    const bakery: GameState = {
      ...base,
      buildings: {
        ...base.buildings,
        bakery: true,
        silo: { ...base.buildings.silo, built: true, wheat: 5 },
      },
      kitchen: { ...base.kitchen, raw: 6, flour: 2, bread: 0 },
      worker: {
        ...base.worker,
        x: FARM_LAYOUT.kitchen.x + 2.3,
        z: FARM_LAYOUT.kitchen.z + 0.25,
      },
    };
    const next = stepMany(bakery, 20);
    expect(next.stats.breadBaked).toBeGreaterThan(0);
    expect(next.kitchen.bread).toBeGreaterThan(0);
  });

  it('fills dairy milk and churns cheese and butter in the barn', () => {
    const base = withBarn(createInitialState());
    const dairy: GameState = {
      ...base,
      buildings: {
        ...base.buildings,
        dairy: {
          built: true,
          cows: 1,
          milk: 0,
          level: 1,
          bank: 0,
          fillTimer: 0,
        },
      },
      kitchen: { ...base.kitchen, milk: 4, raw: 0 },
      worker: {
        ...base.worker,
        x: FARM_LAYOUT.kitchen.x + 2.3,
        z: FARM_LAYOUT.kitchen.z + 0.25,
      },
    };
    const withMilk = stepMany(dairy, 46);
    expect(withMilk.buildings.dairy.milk).toBeGreaterThan(0);
    expect(
      withMilk.stats.cheeseMade + withMilk.stats.butterMade,
    ).toBeGreaterThan(0);
    expect(BAKERY_COST).toBeGreaterThan(0);
  });
});

describe('egg tower hand-picking, harvester and new upgrades', () => {
  it('hand-picks one sheaf per hold without a scythe while the scythe stays instant', () => {
    const state = createInitialState();
    const clump = state.buildings.wheatField[0];
    if (!clump) throw new Error('expected a wheat clump');
    const atClump = place(state, { x: clump.x, z: clump.z });
    const early = stepMany(atClump, 1.5);
    expect(early.worker.carriedWheat).toBe(0);
    const picked = stepMany(atClump, 3);
    expect(picked.worker.carriedWheat).toBe(1);
    expect(picked.buildings.wheatField[0]?.regrowTimer).toBeGreaterThan(0);
    // Walking away resets the hold timer before a cob is picked.
    const movedAway = stepMany(atClump, 1);
    expect(movedAway.worker.carriedWheat).toBe(0);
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
      stepSimulation(scythe, IDLE, MAX_STEP_SECONDS).worker.carriedWheat,
    ).toBe(2);
  });

  it('hires the harvester from its pad and harvests every ripe clump into the silo', () => {
    const base = createInitialState();
    const rich: GameState = {
      ...base,
      coins: 500,
      stats: { ...base.stats, wheatHarvested: 12 },
      buildings: {
        ...base.buildings,
        scythe: true,
        silo: { ...base.buildings.silo, built: true, wheat: 0 },
        wheatField: base.buildings.wheatField.map((entry) => ({
          ...entry,
          regrowTimer: 0,
        })),
      },
    };
    const pad = getPurchaseStations(rich).find(
      (station) => station.id === 'upgrade-harvester',
    );
    if (!pad) throw new Error('expected harvester upgrade pad');
    expect(pad.locked).toBe(false);
    const hired = stepMany(
      place(rich, { x: pad.x, z: pad.z }),
      PURCHASE_DWELL_SECONDS + 6,
    );
    expect(hired.upgrades.harvester).toBeGreaterThanOrEqual(2);
    const working: GameState = {
      ...hired,
      worker: { ...hired.worker, x: 0.5, z: 8.5 },
    };
    const after = stepMany(working, 20);
    expect(after.stats.wheatHarvested).toBeGreaterThan(12);
    expect(after.buildings.silo.wheat).toBeGreaterThan(0);
    // Once the field is clear the harvester idles instead of walking forever.
    const cleared: GameState = {
      ...after,
      buildings: {
        ...after.buildings,
        wheatField: after.buildings.wheatField.map((entry) => ({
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
          carriedWheat: 0,
        },
      },
    };
    const idle = stepMany(cleared, 2);
    expect(idle.employees.harvester.path).toEqual([]);
  });

  it('returns carried wheat to the silo when the harvester is fired', () => {
    const state = createInitialState();
    const loaded: GameState = {
      ...state,
      automation: { ...state.automation, harvester: true },
      employees: {
        ...state.employees,
        harvester: { ...state.employees.harvester, carriedWheat: 5 },
      },
    };
    const fired = fireEmployee(loaded, 'harvester');
    expect(fired.automation.harvester).toBe(false);
    expect(fired.employees.harvester.carriedWheat).toBe(0);
    expect(fired.buildings.silo.wheat).toBe(5);
  });

  it('offers the new upgrade tracks only when their building exists', () => {
    const state = createInitialState();
    const ids = getPurchaseStations(state).map((station) => station.id);
    expect(ids).not.toContain('upgrade-coldCellar');
    expect(ids).not.toContain('upgrade-coop');
    expect(ids).not.toContain('upgrade-kitchen');
    expect(ids).not.toContain('upgrade-harvester');
    const built: GameState = {
      ...state,
      stats: { ...state.stats, wheatHarvested: 20 },
      buildings: {
        ...state.buildings,
        barnBuilt: true,
        chickenArea: true,
        coldCellar: true,
      },
      coops: state.coops.map((coop) => ({ ...coop, unlocked: true })),
    };
    const builtIds = getPurchaseStations(built).map((station) => station.id);
    expect(builtIds).toContain('upgrade-kitchen');
    expect(builtIds).toContain('upgrade-coop');
    expect(builtIds).toContain('upgrade-harvester');
    expect(builtIds).toContain('upgrade-coldCellar');
  });

  it('derives base-only stats and applies well/storage/trash bonuses from state', () => {
    const base = getDerivedStats(createInitialState().upgrades);
    const upgraded = getDerivedStats({
      ...createInitialState().upgrades,
      coldCellar: 3,
      trash: 3,
    });
    expect(upgraded.rotMultiplier).toBeLessThan(base.rotMultiplier);
    expect(upgraded.trashCapacity).toBe(15);
    // Base-only economy: removed tracks no longer move these values.
    expect(upgraded.wheatRegrowSeconds).toBe(base.wheatRegrowSeconds);
    expect(upgraded.wheatYield).toBe(base.wheatYield);
    expect(upgraded.handPickSeconds).toBe(base.handPickSeconds);
    expect(upgraded.weaselIntervalMultiplier).toBe(
      base.weaselIntervalMultiplier,
    );
    expect(upgraded.starChance).toBe(base.starChance);
    const built = getDerivedStatsForState({
      upgrades: createInitialState().upgrades,
      buildings: {
        ...createInitialState().buildings,
        wellBuilt: true,
        eggStorage1: true,
        eggStorage2: true,
        milkStorage1: true,
        milkStorage2: true,
      },
    });
    expect(built.wheatRegrowSeconds).toBeLessThan(base.wheatRegrowSeconds);
    expect(built.wheatYield).toBeGreaterThan(base.wheatYield);
    expect(built.milkCapacity).toBeGreaterThan(base.milkCapacity);
  });

  it('slows coop rot with the cold cellar upgrade', () => {
    const state = withChickenArea(createInitialState());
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

  it('bakes bread from flour and raw eggs once the bakery is built', () => {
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
        silo: { ...state.buildings.silo, built: true, wheat: 50 },
      },
      kitchen: {
        ...state.kitchen,
        raw: 6,
        flour: 6,
        bread: 0,
      },
    };
    const baked = stepMany(base, 10);
    expect(baked.kitchen.bread).toBeGreaterThan(0);
  });
});
