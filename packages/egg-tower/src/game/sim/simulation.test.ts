import { buildingsConfig, clockConfig, economyConfig } from '#/config';
import {
  getCoopEggCapacity,
  getCoopEggCapacityForPurchases,
  getDerivedStats,
  getHenCapacity,
  getSiloCapacity,
} from '#/game/derived-stats';
import {
  getPayrollPerMinute,
  getTotalLoanRemaining,
  roundCurrency,
  takeLoan,
} from '#/game/economy';
import {
  FARM_LAYOUT,
  getBarnSiloPoint,
  getCoopFrontPoint,
  STATION_POINTS,
} from '#/game/layout/positions';
import { LOAN_OFFERS } from '#/game/loans';
import { AUTOMATION_DEFINITIONS } from '#/game/progression';
import { getPurchaseCost } from '#/game/purchases';
import {
  getPurchaseStations,
  PURCHASE_PAD_POSITIONS,
} from '#/game/stations/index';
import {
  IDLE_INPUT,
  place,
  stepMany,
  withBarn,
  withChickenArea,
} from '#/game/test-helpers';
import type { CustomerState, GameState, SimulationEvent } from '#/game/types';
import { getFrontCustomer, getQueueCustomers } from './sim-customers';
import { fireEmployee } from './sim-employees';
import { sleepThroughNight } from './sim-tick';
import {
  createInitialState,
  setWorkerTarget,
  stepSimulation,
} from './simulation';

function withCoins(state: GameState, coins: number): GameState {
  return { ...state, coins };
}

function withActiveLoan(
  state: GameState,
  offerId: 'small' | 'medium' | 'large' = 'medium',
): GameState {
  const next = takeLoan(state, offerId);
  // Keep the test's starting wallet untouched while debt is active.
  return { ...next, coins: state.coins };
}

function withLoanPaidFully(state: GameState): GameState {
  return {
    ...state,
    loans: [
      {
        id: 'medium',
        remaining: 0,
        paid: LOAN_OFFERS.medium.principal,
        milestonesReached: 4,
      },
    ],
  };
}

describe('egg tower simulation', () => {
  it('starts with starter cash, a locked chicken area and a waiting customer', () => {
    const state = createInitialState();
    const front = getFrontCustomer(state.market);

    expect(state.coins).toBe(50);
    expect(state.purchases['chicken-area'] >= 1).toBe(false);
    expect(state.purchases.barn >= 1).toBe(false);
    expect(state.loans).toEqual([]);
    expect(state.coops.filter((coop) => coop.unlocked)).toHaveLength(0);
    expect(state.coops[0]?.hens).toBe(0);
    expect(front?.phase).toBe('waiting');
    expect(front?.remaining).toBe(
      getDerivedStats(state.purchases).customerDemand,
    );
  });

  it('records one stat snapshot per minute of simulated play', () => {
    const state = withBarn(withChickenArea(createInitialState()));
    const stepped = stepMany(state, 60);
    const history = stepped.statsHistory;

    expect(history).toHaveLength(2);
    expect(history[0]).toEqual({
      at: 0,
      eggsLaid: 0,
      eggsCollected: 0,
      eggsCooked: 0,
      eggsSold: 0,
      milkProduced: 0,
      milkCollected: 0,
      milkChurned: 0,
      milkSold: 0,
    });
    expect(history[1]).toEqual({
      at: 60,
      eggsLaid: stepped.stats.eggsLaid,
      eggsCollected: stepped.stats.eggsCollected,
      eggsCooked: stepped.stats.eggsCooked,
      eggsSold: stepped.stats.eggsSold,
      milkProduced: stepped.stats.milkProduced,
      milkCollected: stepped.stats.milkCollected,
      milkChurned: stepped.stats.milkChurned,
      milkSold: stepped.stats.milkSold,
    });
    expect(history[1]?.eggsLaid).toBeGreaterThan(0);
  });

  it('clones the v4 arrays and tracks so advancing never mutates the snapshot', () => {
    const state = withChickenArea(createInitialState());
    const next = stepSimulation(state, IDLE_INPUT, clockConfig.maxStepSeconds);
    expect(next.lamps).toEqual(state.lamps);
    expect(next.lamps).not.toBe(state.lamps);
    expect(next.buildings).not.toBe(state.buildings);
    expect(next.buildings.silo).not.toBe(state.buildings.silo);
    expect(next.buildings.dairy).not.toBe(state.buildings.dairy);
    expect(next.buildings.wheatField).not.toBe(state.buildings.wheatField);
    expect(next.buildings.wheatField[0]).not.toBe(
      state.buildings.wheatField[0],
    );
    expect(next.employees).not.toBe(state.employees);
    expect(next.kitchen).not.toBe(state.kitchen);
    expect(next.purchases).not.toBe(state.purchases);
    expect(next.cheats).not.toBe(state.cheats);
    expect(next.market.stand).not.toBe(state.market.stand);
    expect(next.truck).not.toBe(state.truck);
    expect(next.marketingRemaining).toBe(state.marketingRemaining);
  });

  it('does not record a new sample between minute boundaries', () => {
    const state = withBarn(withChickenArea(createInitialState()));
    const history = stepMany(state, 90).statsHistory;
    expect(history).toHaveLength(2);
    expect(history[0]?.at).toBe(0);
    expect(history[1]?.at).toBe(60);
  });

  it('freezes the stat history once the run is over', () => {
    const state = {
      ...withChickenArea(createInitialState()),
      elapsed: 610,
      gameOver: true,
    };
    const next = stepSimulation(state, IDLE_INPUT, 100);
    expect(next.statsHistory).toBe(state.statsHistory);
  });

  it('caps a single step and ignores non-positive deltas', () => {
    const state = withChickenArea(createInitialState());

    expect(stepSimulation(state, IDLE_INPUT, 0)).toBe(state);
    expect(stepSimulation(state, IDLE_INPUT, -1)).toBe(state);

    const stepped = stepSimulation(state, IDLE_INPUT, 5);
    expect(stepped.elapsed).toBeCloseTo(clockConfig.maxStepSeconds);
  });

  it('keeps a single coop and respects its laying cap', () => {
    const state = withChickenArea(createInitialState());
    expect(state.coops).toHaveLength(1);
    expect(state.coops.filter((coop) => coop.unlocked)).toHaveLength(1);

    const coop = state.coops[0];
    if (!coop) throw new Error('expected coop');
    const quota = state.purchases['chicken-area'];
    const storage = getCoopEggCapacityForPurchases(state.purchases);
    const laid = stepMany(state, 120);
    expect(laid.stats.eggsLaid).toBeLessThanOrEqual(
      storage * getHenCapacity(quota),
    );
  });

  it('moves the worker toward a tap target and stops there', () => {
    const state = withChickenArea(createInitialState());
    let moved = setWorkerTarget(state, { x: 3, z: 10 });
    moved = stepMany(moved, 3);

    expect(moved.worker.x).toBeCloseTo(3, 1);
    expect(moved.worker.z).toBeCloseTo(10, 1);
    expect(moved.worker.target).toBeNull();
    expect(moved.worker.isMoving).toBe(false);
  });

  it('clamps tap targets and worker movement to the farm bounds', () => {
    const state = withChickenArea(createInitialState());
    const target = setWorkerTarget(state, { x: 500, z: -500 });

    expect(target.worker.target?.x).toBeLessThanOrEqual(16);
    expect(target.worker.target?.z).toBeGreaterThanOrEqual(-16);

    const moved = stepMany(target, 30);
    expect(moved.worker.x).toBeLessThanOrEqual(16);
    expect(moved.worker.z).toBeGreaterThanOrEqual(-16);
  });

  it('cannot walk through a coop building with keyboard movement', () => {
    const state = withChickenArea(createInitialState());
    const fromRight = {
      ...state,
      worker: { ...state.worker, x: 10, z: 1.5 },
    };
    const moved = stepMany(fromRight, 3, { move: { x: -1, z: 0 } });

    // The raised 3×3 coop house occupies x 5..8, z 0..3 in the yard; walking
    // west from the open east half stops at its eastern wall.
    expect(moved.worker.x).toBeGreaterThan(8 + 0.34);
    expect(moved.worker.x).toBeLessThan(fromRight.worker.x);
  });

  it('cannot target a point inside a building', () => {
    const state = withChickenArea(createInitialState());
    const withBarn = {
      ...state,
      purchases: { ...state.purchases, barn: 1 },
    };
    const target = setWorkerTarget(withBarn, {
      x: FARM_LAYOUT.kitchen.x,
      z: FARM_LAYOUT.kitchen.z,
    });

    expect(
      Math.abs((target.worker.target?.x ?? 0) - FARM_LAYOUT.kitchen.x) > 1 ||
        Math.abs((target.worker.target?.z ?? 0) - FARM_LAYOUT.kitchen.z) > 1,
    ).toBe(true);
  });

  it('leaves the unpurchased barn plot walkable until the barn is built', () => {
    const state = withChickenArea(createInitialState());
    const target = setWorkerTarget(state, {
      x: FARM_LAYOUT.kitchen.x,
      z: FARM_LAYOUT.kitchen.z,
    });
    expect(target.worker.target).toEqual({
      x: FARM_LAYOUT.kitchen.x,
      z: FARM_LAYOUT.kitchen.z,
    });
  });

  it('collects eggs automatically near a coop up to carrying capacity', () => {
    const state = withChickenArea(createInitialState());
    const _derived = getDerivedStats(state.purchases);
    const eggCapacity = getCoopEggCapacityForPurchases(state.purchases);
    const fullCoops: GameState = {
      ...state,
      coops: state.coops.map((coop) => ({
        ...coop,
        eggs: coop.unlocked ? eggCapacity : 0,
      })),
    };

    const near = place(
      fullCoops,
      getCoopFrontPoint(FARM_LAYOUT.coops[0] ?? { x: 0, z: 0 }),
    );
    const collected = stepSimulation(
      near,
      IDLE_INPUT,
      clockConfig.maxStepSeconds,
    );

    expect(collected.worker.carriedRaw).toBe(eggCapacity);
    expect(collected.stats.eggsCollected).toBe(eggCapacity);
    expect(collected.coops[0]?.eggs).toBe(0);
  });

  it('stops collecting once the worker is at capacity', () => {
    const state = withChickenArea(createInitialState());
    const derived = getDerivedStats(state.purchases);
    const overfilled: GameState = {
      ...state,
      worker: { ...state.worker, carriedRaw: derived.capacity },
      coops: state.coops.map((coop) => ({
        ...coop,
        eggs: coop.unlocked ? 2 : 0,
      })),
    };
    const near = place(
      overfilled,
      getCoopFrontPoint(FARM_LAYOUT.coops[0] ?? { x: 0, z: 0 }),
    );
    const next = stepSimulation(near, IDLE_INPUT, clockConfig.maxStepSeconds);

    expect(next.worker.carriedRaw).toBe(derived.capacity);
    expect(next.coops[0]?.eggs).toBe(2);
  });

  it('counts wheat and milk carry against basket space for cooked egg pickup', () => {
    const state = withBarn(withChickenArea(createInitialState()));
    const derived = getDerivedStats(state.purchases);
    const setup: GameState = {
      ...state,
      kitchen: { ...state.kitchen, raw: 0, cooked: 2, cookTimer: 0 },
      worker: {
        ...state.worker,
        carriedWheat: derived.capacity - 2,
        carriedMilk: 1,
      },
    };
    const near = place(setup, {
      x: FARM_LAYOUT.kitchen.x + 3,
      z: FARM_LAYOUT.kitchen.z,
    });
    const next = stepSimulation(near, IDLE_INPUT, clockConfig.maxStepSeconds);

    expect(next.worker.carriedCooked).toBe(1);
    expect(next.kitchen.cooked).toBe(1);
    expect(next.worker.carriedWheat).toBe(derived.capacity - 2);
    expect(next.worker.carriedMilk).toBe(1);
  });

  it('keeps the worker from walking through the sales stand', () => {
    const state = withChickenArea(createInitialState());
    const standZ = FARM_LAYOUT.market.z;
    const fromNorth = {
      ...state,
      worker: {
        ...state.worker,
        x: FARM_LAYOUT.market.x,
        z: standZ - 3.5,
      },
    };
    const moved = stepMany(fromNorth, 4, { move: { x: 0, z: 1 } });
    expect(moved.worker.z).toBeLessThanOrEqual(standZ - 0.9);
    expect(moved.worker.z).toBeGreaterThan(standZ - 1.6);
  });

  it('fills a purchase pad bank from the wallet and auto-buys the upgrade', () => {
    const state = withChickenArea(createInitialState());
    const pad = PURCHASE_PAD_POSITIONS['upgrade-trash'];
    if (!pad) {
      throw new Error('expected the trash upgrade pad');
    }
    const cost = getPurchaseCost('trash', 1) ?? 0;
    const standing = withCoins(
      place(state, pad),
      // Bank fills at $12/s; give enough cash to complete in one simulated half.
      cost + 5,
    );

    // The pad only begins banking after the 666ms dwell delay.
    const dwelling = stepMany(
      standing,
      economyConfig.purchaseBank.dwellSeconds - 0.1,
    );
    expect(dwelling.purchases.trash).toBe(1);
    expect(dwelling.coins).toBe(standing.coins);
    const next = stepMany(
      standing,
      economyConfig.purchaseBank.dwellSeconds + Math.ceil(cost / 12) + 1,
    );
    expect(next.purchases.trash).toBe(2);
    expect(standing.purchases.trash).toBe(1);
    expect(next.purchases).not.toBe(standing.purchases);
    // Leftover wallet cash can immediately start banking the next level.
    expect(next.coins + (next.purchaseBanks.trash ?? 0)).toBeCloseTo(
      standing.coins - cost,
      1,
    );
  });

  it('has no coop plot stations on a fresh single-coop farm', () => {
    const state = withChickenArea(createInitialState());
    const stations = getPurchaseStations(state);
    expect(stations.some((station) => station.id === 'plot-0')).toBe(false);
    expect(stations.some((station) => station.id === 'upgrade-queue')).toBe(
      false,
    );
    expect(stations.some((station) => station.id === 'upgrade-marketing')).toBe(
      false,
    );
  });

  it('banks partial funds on a pad when the wallet runs out first', () => {
    const state = withChickenArea(createInitialState());
    const pad = PURCHASE_PAD_POSITIONS['upgrade-trash'];
    if (!pad) {
      throw new Error('expected the trash upgrade pad');
    }
    const poor = withCoins(place(state, pad), 5);
    const beforeDwell = stepMany(
      poor,
      economyConfig.purchaseBank.dwellSeconds - 0.1,
    );
    expect(beforeDwell.coins).toBe(5);
    expect(beforeDwell.purchaseDwell?.elapsed).toBeGreaterThan(0.5);
    const next = stepMany(poor, economyConfig.purchaseBank.dwellSeconds + 1);

    expect(next.coins).toBeGreaterThanOrEqual(0);
    expect(next.coins).toBeLessThanOrEqual(0.01);
    expect(next.purchaseBanks.trash).toBeCloseTo(5, 1);
    expect(next.purchases.trash).toBe(1);
  });

  it('speeds up top-up the longer the worker stands on an active pad', () => {
    const state = withChickenArea(createInitialState());
    const pad = PURCHASE_PAD_POSITIONS['upgrade-trash'];
    if (!pad) {
      throw new Error('expected the trash upgrade pad');
    }
    const trashCost = getPurchaseCost('trash', 1) ?? 0;
    // Stay below the cost so the pad keeps ramping from the wallet-only rate
    // instead of jumping to the 3-second full-funding shortcut.
    let standing = withCoins(place(state, pad), trashCost - 15);
    standing = stepMany(
      standing,
      economyConfig.purchaseBank.dwellSeconds + 0.1,
    );
    const earlyCoins = standing.coins;
    standing = stepMany(standing, 0.2);
    const earlyDrain = earlyCoins - standing.coins;

    let later = standing;
    later = stepMany(later, 2);
    const lateCoins = later.coins;
    later = stepMany(later, 0.2);
    const lateDrain = lateCoins - later.coins;

    expect(earlyDrain).toBeGreaterThan(0);
    expect(lateDrain).toBeGreaterThan(earlyDrain);
    expect(lateDrain).toBeLessThan(earlyDrain * 3);
  });

  it('resets the dwell timer when the worker moves off a pad', () => {
    const state = withChickenArea(createInitialState());
    const pad = PURCHASE_PAD_POSITIONS['upgrade-trash'];
    if (!pad) {
      throw new Error('expected the trash upgrade pad');
    }
    const standing = withCoins(place(state, pad), 100);
    const partial = stepMany(
      standing,
      economyConfig.purchaseBank.dwellSeconds - 0.1,
    );
    expect(partial.purchaseDwell?.elapsed).toBeGreaterThan(0.5);
    expect(partial.coins).toBe(100);

    const offPad = place(partial, { x: 0, z: 4 });
    const moved = stepMany(offPad, 0.2);
    expect(moved.purchaseDwell).toBeNull();
    expect(moved.coins).toBe(100);
  });

  it('pauses new customers at night while keeping the existing queue', () => {
    const state = withChickenArea(createInitialState());
    const derived = getDerivedStats(state.purchases);
    const night: GameState = {
      ...state,
      timeOfDay: 0.8,
      market: {
        ...state.market,
        nextCustomerTimer: 0.1,
        customers: [
          {
            ...(state.market.customers[0] as CustomerState),
            patience: derived.customerPatience,
          },
        ],
      },
    };
    const next = stepMany(night, 20);
    const queued = getQueueCustomers(next.market.customers);
    // The waiting customer is still in line even after dark.
    expect(queued.length).toBe(1);
    expect(
      queued[0]?.phase === 'waiting' || queued[0]?.phase === 'leaving',
    ).toBe(true);

    const lockedDay: GameState = {
      ...night,
      cheats: { ...night.cheats, timeOverride: 'noon' },
    };
    const spawned = stepMany(lockedDay, 20);
    expect(getQueueCustomers(spawned.market.customers).length).toBeGreaterThan(
      queued.length,
    );
  });

  it('prices upgrades by level', () => {
    const cost = getPurchaseCost('kitchen', 1) ?? 0;
    expect(getPurchaseCost('kitchen', 2) ?? 0).toBeGreaterThan(cost);
    // Silo is pre-built at level 1 and upgrades to level 2 (27) then 3 (65).
    expect(getPurchaseCost('silo', 1)).toBe(27);
    expect(getPurchaseCost('silo', 2)).toBe(65);
  });

  it('buys hens, upgrades and automation through pads', () => {
    const state = withBarn(withChickenArea(createInitialState()));
    const plotBought = state;

    // Add-hen pad adds a hen to the coop up to its capacity.
    const henStation = getPurchaseStations(plotBought).find(
      (station) => station.id === 'add-hen',
    );
    if (!henStation) throw new Error('expected add-hen');
    const henBought = stepMany(
      withCoins(place(plotBought, henStation), buildingsConfig.prices.hen + 5),
      economyConfig.purchaseBank.dwellSeconds + 5,
    );
    expect(henBought.coops[0]?.hens).toBe((plotBought.coops[0]?.hens ?? 0) + 1);

    // Upgrade-coop pad raises the coop upgrade track.
    const coopStation = getPurchaseStations(henBought).find(
      (station) => station.id === 'upgrade-coop',
    );
    if (!coopStation) throw new Error('expected upgrade-coop');
    const coopBought = stepMany(
      withCoins(place(henBought, coopStation), coopStation.cost + 5),
      economyConfig.purchaseBank.dwellSeconds + 10,
    );
    expect(coopBought.purchases['chicken-area']).toBe(2);
    expect(
      getHenCapacity(coopBought.purchases['chicken-area']),
    ).toBeGreaterThan(getHenCapacity(1));

    // Egg storage #1 pad raises the coop egg capacity tier.
    const storageStation = getPurchaseStations(coopBought).find(
      (station) => station.id === 'egg-storage-1',
    );
    if (!storageStation) throw new Error('expected egg-storage-1');
    const storageBought = stepMany(
      withCoins(place(coopBought, storageStation), storageStation.cost + 5),
      economyConfig.purchaseBank.dwellSeconds + 10,
    );
    expect(storageBought.purchases['egg-storage']).toBe(1);
    expect(getCoopEggCapacityForPurchases(storageBought.purchases)).toBe(
      getCoopEggCapacityForPurchases(plotBought.purchases) +
        buildingsConfig.coop.capacityPerLevel,
    );

    // Kitchen upgrade pad levels the barn/kitchen track.
    const kitchenPad = PURCHASE_PAD_POSITIONS['upgrade-kitchen'];
    if (!kitchenPad) throw new Error('expected the kitchen upgrade pad');
    const kitchenCost = getPurchaseCost('kitchen', 1) ?? 0;
    const kitchenBought = stepMany(
      withCoins(place(storageBought, kitchenPad), kitchenCost + 5),
      economyConfig.purchaseBank.dwellSeconds + Math.ceil(kitchenCost / 12) + 1,
    );
    expect(kitchenBought.purchases.kitchen).toBe(2);

    // Automation pad is locked until its progress requirement is met.
    const autoPad = PURCHASE_PAD_POSITIONS['automation-autoCollector'];
    if (!autoPad) throw new Error('expected automation pad');
    const richButNew = withCoins(
      {
        ...kitchenBought,
        purchases: { ...kitchenBought.purchases, barn: 1 },
        automation: { ...kitchenBought.automation, autoCollector: false },
      },
      AUTOMATION_DEFINITIONS.autoCollector.cost + 10,
    );
    const lockedAuto = getPurchaseStations(richButNew).find(
      (station) => station.id === 'automation-autoCollector',
    );
    expect(lockedAuto?.locked).toBe(
      richButNew.stats.eggsCollected <
        (AUTOMATION_DEFINITIONS.autoCollector.requirement?.target ?? 0),
    );
    const qualified = {
      ...richButNew,
      stats: {
        ...richButNew.stats,
        eggsCollected:
          AUTOMATION_DEFINITIONS.autoCollector.requirement?.target ?? 0,
      },
    };
    const autoBought = stepMany(
      withCoins(
        place(qualified, autoPad),
        AUTOMATION_DEFINITIONS.autoCollector.cost + 10,
      ),
      economyConfig.purchaseBank.dwellSeconds + 30,
    );
    expect(autoBought.automation.autoCollector).toBe(true);
  });

  it('completes any funded upgrade within 3 seconds of standing on its pad', () => {
    const state = withChickenArea(createInitialState());
    const paidOff: GameState = {
      ...state,
      coins: 1_000_000,
      purchases: { ...state.purchases, barn: 1 },
      loans: withLoanPaidFully(state).loans,
    };
    const pad = getPurchaseStations(paidOff).find(
      (station) => station.id === 'data-center',
    );
    if (!pad) throw new Error('expected data-center pad');
    const done = stepMany(place(paidOff, pad), 3);
    expect(done.purchases['data-center']).toBe(1);
    expect(done.coins).toBeLessThan(paidOff.coins);
  });

  it('buys hens only up to each coop hen capacity', () => {
    const state = withChickenArea(createInitialState());
    const quota = state.purchases['chicken-area'];
    let next = withCoins(state, buildingsConfig.prices.hen * 10);
    let bought = 0;
    while (bought < getHenCapacity(quota)) {
      const pad = getPurchaseStations(next).find(
        (station) => station.id === 'add-hen',
      );
      if (!pad) break;
      next = stepMany(
        place(next, pad),
        economyConfig.purchaseBank.dwellSeconds + 5,
      );
      bought += 1;
    }
    expect(next.coops[0]?.hens).toBe(getHenCapacity(quota));
    expect(
      getPurchaseStations(next).some((station) => station.id === 'add-hen'),
    ).toBe(false);
  });

  it('moves eggs into the kitchen with the auto collector without the worker', () => {
    const state = withBarn(withChickenArea(createInitialState()));
    const ready: GameState = {
      ...state,
      automation: { ...state.automation, autoCollector: true },
      coops: state.coops.map((coop) => ({
        ...coop,
        eggs: coop.unlocked ? 2 : 0,
      })),
    };
    const next = stepMany(ready, 8);

    expect(next.kitchen.raw).toBeGreaterThan(0);
    expect(next.stats.eggsCollected).toBeGreaterThan(0);
  });

  it('lets the hired cook cook at the barn window while the worker is away', () => {
    const state = withBarn(withChickenArea(createInitialState()));
    const derived = getDerivedStats(state.purchases);
    const setup: GameState = {
      ...state,
      automation: { ...state.automation, autoCook: true },
      kitchen: { ...state.kitchen, raw: 3, cooked: 0, cookTimer: 0 },
    };
    const withCook: GameState = {
      ...setup,
      employees: {
        ...setup.employees,
        autoCook: {
          ...setup.employees.autoCook,
          x: FARM_LAYOUT.kitchen.x + 2.15,
          z: FARM_LAYOUT.kitchen.z + 0.25,
        },
      },
    };
    const away = place(withCook, { x: 0, z: 1.2 });
    const next = stepMany(away, derived.cookDuration * 1.1);

    expect(next.accounting.payrollUnpaid).toBe(false);
    expect(next.stats.eggsCooked).toBeGreaterThanOrEqual(1);
    // The cook walks each cooked egg to the stand, so it may already be carried.
    const cookedTotal =
      next.kitchen.cooked +
      next.market.stand.cooked +
      next.employees.autoCook.carriedCooked;
    expect(cookedTotal).toBeGreaterThanOrEqual(1);
  });

  it('keeps an idle stand carrier at the stand when its load has nowhere to go', () => {
    const state = withBarn(withChickenArea(createInitialState()));
    const stand = STATION_POINTS.stand;
    const atStand = {
      x: stand.x,
      z: stand.z,
      goal: 'deliver-stand' as const,
      carriedRaw: 0,
      carriedCooked: 4,
      path: [],
    };
    const fullStand: GameState = {
      ...state,
      automation: { ...state.automation, marketRunner: true },
      employees: {
        ...state.employees,
        marketRunner: { ...state.employees.marketRunner, ...atStand },
      },
      market: {
        ...state.market,
        customers: [],
        stand: { ...state.market.stand, raw: 100, cooked: 100 },
      },
    };
    let next = fullStand;
    for (let second = 0; second < 4; second += 1) {
      next = stepMany(next, 1);
      expect(next.employees.marketRunner.x).toBe(stand.x);
      expect(next.employees.marketRunner.z).toBe(stand.z);
      expect(next.employees.marketRunner.path).toEqual([]);
      expect(next.employees.marketRunner.carriedCooked).toBe(4);
    }
    // Room opens at the stand: the carrier deposits without moving.
    next = stepMany(
      {
        ...next,
        market: {
          ...next.market,
          stand: { ...next.market.stand, raw: 0, cooked: 0 },
        },
      },
      1,
    );
    expect(next.employees.marketRunner.carriedCooked).toBe(0);
    expect(next.employees.marketRunner.goal).toBe('idle');
  });

  it('keeps the harvester roaming idly while the silo is full and delivers when room opens', () => {
    const state = withBarn(withChickenArea(createInitialState()));
    const siloPoint = getBarnSiloPoint();
    const fullSilo: GameState = {
      ...state,
      automation: {
        ...state.automation,
        harvester: true,
      },
      purchases: { ...state.purchases, harvester: 2, scythe: 1 },
      // No hens draining the silo: it stays full at capacity.
      coops: state.coops.map((coop) => ({ ...coop, hens: 0 })),
      buildings: {
        ...state.buildings,
        silo: {
          ...state.buildings.silo,
          wheat: getSiloCapacity(state.purchases.silo),
        },
      },
      employees: {
        ...state.employees,
        harvester: {
          ...state.employees.harvester,
          x: siloPoint.x,
          z: siloPoint.z,
          goal: 'deliver-silo',
          carriedWheat: 2,
          path: [],
        },
      },
    };
    let next = fullSilo;
    // The machine stays in the idle goal with its load, but idles by slowly
    // roaming instead of freezing on the silo spot.
    let moved = false;
    for (let second = 0; second < 8; second += 1) {
      next = stepMany(next, 1);
      const employee = next.employees.harvester;
      expect(employee.goal).toBe('idle');
      expect(employee.carriedWheat).toBe(2);
      if (
        Math.hypot(employee.x - siloPoint.x, employee.z - siloPoint.z) > 0.2
      ) {
        moved = true;
      }
    }
    expect(moved).toBe(true);
    // Wheat is consumed from the silo: room opens and the wandering load is
    // still delivered once the machine gets back to the silo.
    next = stepMany(
      {
        ...next,
        buildings: {
          ...next.buildings,
          silo: { ...next.buildings.silo, wheat: 8 },
        },
      },
      30,
    );
    expect(next.employees.harvester.carriedWheat).toBe(0);
    expect(next.buildings.silo.wheat).toBeGreaterThanOrEqual(8);
    expect(next.buildings.silo.wheat).toBeLessThanOrEqual(12);
  });

  it('counts each employee-harvested wheat unit once in wheatHarvested', () => {
    const base = withBarn(withChickenArea(createInitialState()), 0);
    const ready: GameState = {
      ...base,
      automation: { ...base.automation, harvester: true },
      purchases: { ...base.purchases, harvester: 2, scythe: 1 },
      // Keep hens from eating the silo stock so the delivered load stays
      // in the silo for inspection after the harvest loop runs.
      coops: base.coops.map((coop) => ({ ...coop, hens: 0, eggs: 0 })),
      buildings: {
        ...base.buildings,
        silo: { ...base.buildings.silo, wheat: 0 },
        wheatField: base.buildings.wheatField.map((clump) => ({
          ...clump,
          regrowTimer: 0,
        })),
      },
    };
    let next: GameState = {
      ...ready,
      worker: { ...ready.worker, x: 0.2, z: 0.6 },
    };
    const events: SimulationEvent[] = [];
    for (let tick = 0; tick < 150; tick += 1) {
      next = stepSimulation(
        next,
        IDLE_INPUT,
        clockConfig.maxStepSeconds,
        events,
      );
    }
    const harvested = events.reduce((sum, event) => {
      if (
        event.type === 'egg-transfer' &&
        event.product === 'wheat' &&
        event.toTarget === 'employee'
      ) {
        return sum + event.count;
      }
      return sum;
    }, 0);
    expect(harvested).toBeGreaterThan(0);
    expect(next.buildings.silo.wheat).toBeGreaterThan(0);
    expect(next.stats.wheatHarvested).toBe(harvested);
  });

  it('drives the harvester to a wheat clump before cutting it', () => {
    const base = withBarn(withChickenArea(createInitialState()), 0);
    const ready: GameState = {
      ...base,
      automation: { ...base.automation, harvester: true },
      purchases: { ...base.purchases, harvester: 2, scythe: 1 },
      coops: base.coops.map((coop) => ({ ...coop, hens: 0, eggs: 0 })),
      buildings: {
        ...base.buildings,
        silo: { ...base.buildings.silo, wheat: 0 },
        wheatField: base.buildings.wheatField.map((clump) => ({
          ...clump,
          regrowTimer: 0,
        })),
      },
    };
    let current: GameState = {
      ...ready,
      worker: { ...ready.worker, x: 0.2, z: 0.6 },
    };
    let closest = Number.POSITIVE_INFINITY;
    let cutClump = ready.buildings.wheatField[-1];
    for (let tick = 0; tick < 400; tick += 1) {
      current = stepSimulation(current, IDLE_INPUT, clockConfig.maxStepSeconds);
      const harvester = current.employees.harvester;
      const target = current.buildings.wheatField[harvester.wheatTarget];
      if (harvester.goal === 'cut-wheat' && target) {
        cutClump = target;
        closest = Math.min(
          closest,
          Math.hypot(harvester.x - target.x, harvester.z - target.z),
        );
      }
      if (current.stats.wheatHarvested > 0) break;
    }
    if (cutClump) {
      // The harvester must physically reach the clump (well within a tile),
      // not cut it from across the field.
      expect(closest).toBeLessThan(1.5);
    }
    expect(current.stats.wheatHarvested).toBeGreaterThan(0);
  });

  it('uses the market runner to sell stored eggs automatically', () => {
    const state = withBarn(withChickenArea(createInitialState()));
    const setup: GameState = {
      ...state,
      automation: { ...state.automation, marketRunner: true },
      kitchen: { ...state.kitchen, raw: 2, cooked: 2, cookTimer: 0 },
    };
    const away = place(setup, { x: 0, z: 1.2 });
    const next = stepMany(away, 16);

    expect(next.stats.eggsSold).toBeGreaterThan(0);
    expect(
      next.coins + next.loans.reduce((sum, loan) => sum + loan.paid, 0),
    ).toBeGreaterThan(0);
  });

  it('garnishes sales until the loan is paid and then keeps 100%', () => {
    const state = withChickenArea(createInitialState());
    const derived = getDerivedStats(state.purchases);
    const carrying: GameState = {
      ...withActiveLoan(state),
      worker: {
        ...state.worker,
        carriedRaw: derived.customerDemand + 2,
      },
    };
    const near = place(carrying, STATION_POINTS.stand);
    const garnished = stepSimulation(
      near,
      IDLE_INPUT,
      clockConfig.maxStepSeconds,
    );
    expect(garnished.loans[0]?.paid).toBeGreaterThan(0);
    expect(garnished.coins).toBeCloseTo(
      carrying.coins + garnished.stats.coinsEarned,
    );

    const paidOff = withLoanPaidFully(garnished);
    const sold = stepSimulation(
      place(
        {
          ...paidOff,
          worker: {
            ...paidOff.worker,
            carriedRaw: derived.customerDemand + 2,
          },
          market: { ...paidOff.market, customers: state.market.customers },
        },
        STATION_POINTS.stand,
      ),
      IDLE_INPUT,
      clockConfig.maxStepSeconds,
    );
    const gross = derived.customerDemand * economyConfig.prices.rawEgg;
    expect(sold.loans[0]?.paid).toBe(LOAN_OFFERS.medium.principal);
    expect(sold.loans[0]?.remaining).toBe(0);
    expect(sold.coins).toBeCloseTo(paidOff.coins + gross, 1);
  });

  it('reports loan milestones as they are reached', () => {
    const state = withChickenArea(createInitialState());
    const derived = getDerivedStats(state.purchases);
    const rich: GameState = {
      ...state,
      loans: [
        {
          id: 'medium',
          remaining: 4_500,
          paid: 20_500,
          milestonesReached: 2,
        },
      ],
      worker: { ...state.worker, carriedRaw: derived.customerDemand + 2 },
    };
    const events: SimulationEvent[] = [];
    stepSimulation(
      place(rich, STATION_POINTS.stand),
      IDLE_INPUT,
      clockConfig.maxStepSeconds,
      events,
    );
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'loan-milestone' }),
    );
  });

  it('charges daily wages, pausing staff when wages go unpaid', () => {
    const state = withChickenArea(createInitialState());
    const poor = {
      ...state,
      coins: 0.1,
      nextWeaselTimer: 9999,
      automation: { ...state.automation, autoCook: true, marketRunner: true },
    };
    expect(getPayrollPerMinute(poor)).toBeGreaterThan(0);

    // Wallet cannot cover payroll ($7): payroll is flagged and wages are unpaid.
    const partial = stepMany(
      { ...poor, coins: 1 },
      clockConfig.dayLengthSeconds + 0.2,
    );
    expect(partial.accounting.payrollUnpaid).toBe(true);
    expect(partial.accounting.negativeStreak).toBe(1);
    expect(partial.gameOver).toBe(false);

    const next = stepMany(
      { ...poor, coins: 0.1 },
      clockConfig.dayLengthSeconds + 0.2,
    );
    expect(next.accounting.payrollUnpaid).toBe(true);

    const funded = {
      ...poor,
      coins: 10,
      kitchen: { ...state.kitchen, raw: 3, cooked: 0, cookTimer: 0 },
    };
    const charged = stepMany(funded, clockConfig.dayLengthSeconds + 0.2);
    expect(charged.accounting.payrollUnpaid).toBe(false);
    expect(charged.accounting.negativeStreak).toBe(0);
    expect(charged.coins).toBeLessThan(10);
  });

  it('ends the run on the third consecutive negative day', () => {
    const state = withChickenArea(createInitialState());
    const poor: GameState = {
      ...state,
      coins: 0,
      automation: { ...state.automation, autoCook: true },
    };

    const firstDay = stepMany(poor, clockConfig.dayLengthSeconds + 0.2);
    expect(firstDay.gameOver).toBe(false);
    expect(firstDay.accounting.negativeStreak).toBe(1);

    const secondDay = stepMany(firstDay, clockConfig.dayLengthSeconds);
    expect(secondDay.accounting.negativeStreak).toBe(2);
    expect(secondDay.gameOver).toBe(false);

    const thirdDay = stepMany(secondDay, clockConfig.dayLengthSeconds);
    expect(thirdDay.accounting.negativeStreak).toBe(3);
    expect(thirdDay.gameOver).toBe(true);

    // Once game over is set the simulation stops advancing.
    const frozen = stepMany(thirdDay, 1);
    expect(frozen.elapsed).toBe(thirdDay.elapsed);
  });

  it('settles overdue balance and resets the streak when a sale turns cash positive', () => {
    const state = withChickenArea(createInitialState());
    const derived = getDerivedStats(state.purchases);
    const rough: GameState = {
      ...state,
      coins: -1,
      accounting: {
        ...state.accounting,
        payrollUnpaid: true,
        negativeStreak: 2,
      },
      worker: {
        ...state.worker,
        carriedRaw: derived.customerDemand + 2,
      },
    };

    const near = place(rough, STATION_POINTS.stand);
    const next = stepSimulation(near, IDLE_INPUT, clockConfig.maxStepSeconds);

    expect(next.coins).toBeGreaterThanOrEqual(0);
    expect(next.accounting.negativeStreak).toBe(0);
    expect(next.accounting.payrollUnpaid).toBe(false);
    expect(next.gameOver).toBe(false);
  });

  it('emits a sale event with the wallet and loan split', () => {
    const state = withChickenArea(createInitialState());
    const derived = getDerivedStats(state.purchases);
    const carrying: GameState = {
      ...withActiveLoan(state),
      worker: {
        ...state.worker,
        carriedRaw: derived.customerDemand + 2,
      },
    };
    const events: SimulationEvent[] = [];
    stepSimulation(
      place(carrying, STATION_POINTS.stand),
      IDLE_INPUT,
      clockConfig.maxStepSeconds,
      events,
    );
    const sale = events.find((event) => event.type === 'sale');
    expect(sale).toBeDefined();
    if (sale?.type === 'sale') {
      expect(sale.gross).toBeGreaterThan(0);
      expect(sale.garnish).toBeCloseTo(sale.gross * 0.25, 1);
      expect(sale.wallet).toBeCloseTo(sale.gross - sale.garnish, 2);
    }
  });
});

describe('egg tower simulation events', () => {
  it('emits an egg transfer event when the worker picks up eggs from a coop', () => {
    const state = withChickenArea(createInitialState());
    const _derived = getDerivedStats(state.purchases);
    const fullCoops: GameState = {
      ...state,
      coops: state.coops.map((coop) => ({
        ...coop,
        eggs: coop.unlocked
          ? getCoopEggCapacityForPurchases(state.purchases)
          : 0,
      })),
    };
    const near = place(
      fullCoops,
      getCoopFrontPoint(FARM_LAYOUT.coops[0] ?? { x: 0, z: 0 }),
    );
    const events: SimulationEvent[] = [];
    stepSimulation(near, IDLE_INPUT, clockConfig.maxStepSeconds, events);

    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'egg-transfer',
        toTarget: 'worker',
        cooked: false,
        count: getCoopEggCapacity(0),
      }),
    );
  });

  it('emits transfer events for kitchen deposits', () => {
    const state = withBarn(withChickenArea(createInitialState()));
    const carrying: GameState = {
      ...state,
      worker: { ...state.worker, carriedRaw: 2 },
    };
    const kitchenEvents: SimulationEvent[] = [];
    stepSimulation(
      place(carrying, {
        x: FARM_LAYOUT.kitchen.x + 2.4,
        z: FARM_LAYOUT.kitchen.z,
      }),
      IDLE_INPUT,
      clockConfig.maxStepSeconds,
      kitchenEvents,
    );
    expect(kitchenEvents).toContainEqual(
      expect.objectContaining({ toTarget: 'kitchen', cooked: false, count: 2 }),
    );
  });

  it('records why a customer left the queue', () => {
    const state = withChickenArea(createInitialState());
    const derived = getDerivedStats(state.purchases);
    const served = stepSimulation(
      place(
        {
          ...state,
          worker: { ...state.worker, carriedRaw: derived.customerDemand + 1 },
        },
        STATION_POINTS.stand,
      ),
      IDLE_INPUT,
      clockConfig.maxStepSeconds,
    );
    expect(
      served.market.customers.find((customer) => customer.id === 1)
        ?.leaveReason,
    ).toBe('served');

    const angry = stepMany(state, derived.customerPatience + 0.2);
    expect(
      angry.market.customers.find((customer) => customer.id === 1)?.leaveReason,
    ).toBe('angry');
  });
});

describe('egg tower rotten eggs and trash', () => {
  it('discards carried and nearby rotten eggs near the trash bin', () => {
    const state = withBarn(withChickenArea(createInitialState()));
    const derived = getDerivedStats(state.purchases);
    const loaded: GameState = {
      ...state,
      nextWeaselTimer: 9999,
      worker: {
        ...state.worker,
        carriedRaw: 1,
        carriedRotten: 2,
      },
      kitchen: { ...state.kitchen, rawRotten: 2, cookedRotten: 1 },
      coops: state.coops.map((coop, index) =>
        index === 0 ? { ...coop, eggs: 2, rotten: 2 } : { ...coop },
      ),
    };
    // Stand right beside the 1×1 trash bin: near the bin but close enough
    // to the barn's rotten stock (trash radius 2.2 from the kitchen/goods).
    const besideTrash = {
      x: FARM_LAYOUT.trash.x,
      z: FARM_LAYOUT.trash.z,
    };
    const trashed = stepMany(
      place(loaded, besideTrash),
      clockConfig.maxStepSeconds,
    );
    expect(trashed.worker.carriedRotten).toBe(0);
    expect(trashed.worker.carriedRaw).toBe(1);
    expect(trashed.kitchen.rawRotten).toBe(0);
    expect(trashed.kitchen.cookedRotten).toBe(0);
    // Carried (2) + kitchen (3) rotten eggs were trashed; a far coop stays untouched.
    expect(trashed.stats.eggsTrashed).toBeGreaterThanOrEqual(5);
    expect(trashed.coops[0]?.rotten).toBe(2);
    expect(trashed.coops[0]?.eggs).toBe(2);
    // Basket capacity is unchanged for fresh eggs.
    expect(trashed.worker.carriedRaw).toBeLessThanOrEqual(derived.capacity);
  });

  it('routes spoiled specialty goods to goods stats instead of egg stats', () => {
    const state = withBarn(withChickenArea(createInitialState()));
    const loaded: GameState = {
      ...state,
      nextWeaselTimer: 9999,
      coops: state.coops.map((coop) => ({ ...coop, eggs: 0, rotten: 0 })),
      kitchen: { ...state.kitchen, raw: 0, cooked: 0 },
      worker: { ...state.worker, carriedRaw: 0, carriedCooked: 0 },
      market: {
        ...state.market,
        nextCustomerTimer: 9999,
        customers: [],
        stand: {
          ...state.market.stand,
          raw: 0,
          cooked: 0,
          bread: 1,
          cheese: 1,
          rawRotten: 0,
          cookedRotten: 0,
          breadRotten: 0,
          cheeseRotten: 0,
          breadRotTimer: 0,
          cheeseRotTimer: 0,
        },
      },
    };
    const settled = stepMany(loaded, economyConfig.rot.eggSeconds + 0.3);
    expect(settled.stats.eggsRotten).toBe(0);
    expect(settled.stats.goodsRotten).toBeGreaterThanOrEqual(2);
  });

  it('clears specialty goods when the worker trashes spoiled stock', () => {
    const state = withBarn(withChickenArea(createInitialState()));
    const loaded: GameState = {
      ...state,
      nextWeaselTimer: 9999,
      // Level-3 trash bin holds 15 units so all 12 spoiled goods below fit.
      purchases: { ...state.purchases, trash: 3 },
      buildings: { ...state.buildings, trash: { units: 0 } },
      kitchen: {
        ...state.kitchen,
        rawRotten: 1,
        cookedRotten: 1,
        flourRotten: 1,
        breadRotten: 2,
        milkRotten: 1,
        cheeseRotten: 1,
        butterRotten: 1,
        rawRotTimer: 12,
        cookedRotTimer: 13,
        flourRotTimer: 14,
        breadRotTimer: 15,
        milkRotTimer: 16,
        cheeseRotTimer: 17,
        butterRotTimer: 18,
      },
      market: {
        ...state.market,
        stand: {
          ...state.market.stand,
          bread: 2,
          breadRotten: 1,
          breadRotTimer: 19,
          milkRotten: 1,
          milkRotTimer: 20,
          cheeseRotten: 1,
          cheeseRotTimer: 21,
          butterRotten: 1,
          butterRotTimer: 22,
        },
      },
    };
    const besideTrash = place(loaded, {
      x: FARM_LAYOUT.trash.x,
      z: FARM_LAYOUT.trash.z,
    });
    const trashed = stepMany(besideTrash, clockConfig.maxStepSeconds);
    expect(trashed.kitchen.rawRotten).toBe(0);
    expect(trashed.kitchen.cookedRotten).toBe(0);
    expect(trashed.kitchen.flourRotten).toBe(0);
    expect(trashed.kitchen.breadRotten).toBe(0);
    expect(trashed.kitchen.milkRotten).toBe(0);
    expect(trashed.kitchen.cheeseRotten).toBe(0);
    expect(trashed.kitchen.butterRotten).toBe(0);
    expect(trashed.kitchen.rawRotTimer).toBe(0);
    expect(trashed.kitchen.cookedRotTimer).toBe(0);
    expect(trashed.kitchen.flourRotTimer).toBe(0);
    expect(trashed.kitchen.breadRotTimer).toBe(0);
    expect(trashed.kitchen.milkRotTimer).toBe(0);
    expect(trashed.kitchen.cheeseRotTimer).toBe(0);
    expect(trashed.kitchen.butterRotTimer).toBe(0);
    expect(trashed.market.stand.bread).toBe(2);
    expect(trashed.market.stand.breadRotten).toBe(0);
    expect(trashed.market.stand.milkRotten).toBe(0);
    expect(trashed.market.stand.cheeseRotten).toBe(0);
    expect(trashed.market.stand.butterRotten).toBe(0);
    expect(trashed.market.stand.breadRotTimer).toBe(0);
    expect(trashed.market.stand.milkRotTimer).toBe(0);
    expect(trashed.market.stand.cheeseRotTimer).toBe(0);
    expect(trashed.market.stand.butterRotTimer).toBe(0);
    // Kitchen eggs (2) + stand eggs (0); kitchen goods (6) + stand goods (4).
    expect(trashed.stats.eggsTrashed).toBe(2);
    expect(trashed.stats.goodsTrashed).toBe(10);
  });

  it('reaches the coop front from dirt so rotten coop eggs never deadlock the trash collector', () => {
    const state = withChickenArea(createInitialState());
    const coop = state.coops[0];
    if (!coop) throw new Error('expected a single coop');
    const front = getCoopFrontPoint(coop);
    const loaded: GameState = {
      ...state,
      nextWeaselTimer: 9999,
      automation: { ...state.automation, autoTrash: true },
      coops: state.coops.map((entry, index) =>
        index === 0 ? { ...entry, eggs: 0, rotten: 2 } : { ...entry },
      ),
    };
    let current = loaded;
    let pickedUpAtTick = -1;
    // Step long enough for the collector to walk out, pick up and dump.
    for (let tick = 0; tick < 400; tick += 1) {
      current = stepSimulation(current, IDLE_INPUT, clockConfig.maxStepSeconds);
      if (pickedUpAtTick < 0 && current.employees.autoTrash.carriedRotten > 0) {
        pickedUpAtTick = tick;
      }
      if (current.stats.eggsTrashed >= 2) {
        break;
      }
    }
    // The collector only stands on dirt, so the coop front is served from the
    // nearest dirt cell instead of the exact point.
    expect(
      Math.hypot(
        current.employees.autoTrash.x - front.x,
        current.employees.autoTrash.z - front.z,
      ),
    ).toBeGreaterThan(0.2);
    expect(pickedUpAtTick).toBeGreaterThanOrEqual(0);
    expect(current.coops[0]?.rotten).toBe(0);
    expect(current.stats.eggsTrashed).toBeGreaterThanOrEqual(2);
  });

  it('lets a hired employee be fired with no refund and returns carry', () => {
    const state = withChickenArea(createInitialState());
    const hired: GameState = {
      ...state,
      purchases: { ...state.purchases, barn: 1 },
      automation: {
        ...state.automation,
        autoCollector: true,
        autoTrash: true,
      },
      employees: {
        ...state.employees,
        autoCollector: {
          ...state.employees.autoCollector,
          carriedRaw: 2,
          path: [{ x: 1, z: 2 }],
        },
        autoTrash: {
          ...state.employees.autoTrash,
          carriedRotten: 1,
        },
      },
    };
    const before = getPayrollPerMinute(hired);
    const fired = fireEmployee(hired, 'autoCollector');
    expect(fired.automation.autoCollector).toBe(false);
    expect(getPayrollPerMinute(fired)).toBeLessThan(before);
    expect(fired.coins).toBe(hired.coins);
    expect(fired.employees.autoCollector.carriedRaw).toBe(0);
    expect(fired.employees.autoCollector.path).toEqual([]);
    expect(fired.coops[0]?.eggs).toBe((state.coops[0]?.eggs ?? 0) + 2);
    expect(fired.stats.eggsTrashed).toBe(0);
    // The pad becomes purchasable again once the requirement is met.
    const purchasable = getPurchaseStations({
      ...fired,
      stats: { ...fired.stats, eggsCollected: 99 },
    });
    expect(
      purchasable.some((station) => station.id === 'automation-autoCollector'),
    ).toBe(true);
  });

  it('clears carried rotten eggs when its trash collector is fired', () => {
    const state = withChickenArea(createInitialState());
    const hired: GameState = {
      ...state,
      automation: { ...state.automation, autoTrash: true },
      employees: {
        ...state.employees,
        autoTrash: { ...state.employees.autoTrash, carriedRotten: 3 },
      },
    };
    const fired = fireEmployee(hired, 'autoTrash');
    expect(fired.automation.autoTrash).toBe(false);
    expect(fired.employees.autoTrash.carriedRotten).toBe(0);
    expect(fired.stats.eggsTrashed).toBe(3);
  });
});

describe('egg tower wheat field speed and sleep', () => {
  const NORTH = { move: { x: 0, z: -1 } };

  it('stays 50% slow inside the wheat field and normal speed outside, without ejecting', () => {
    const state = withChickenArea(createInitialState());
    const outside = place(state, { x: 5, z: FARM_LAYOUT.wheatField.maxZ + 2 });
    const inside = place(state, {
      x: 5,
      z: FARM_LAYOUT.wheatField.maxZ - 0.5,
    });
    const dt = clockConfig.maxStepSeconds;
    const steps = 4;
    let movedOutside = outside;
    let movedInside = inside;
    for (let i = 0; i < steps; i += 1) {
      movedOutside = stepSimulation(movedOutside, NORTH, dt);
      movedInside = stepSimulation(movedInside, NORTH, dt);
    }
    const outsideDistance = outside.worker.z - movedOutside.worker.z;
    const insideDistance = inside.worker.z - movedInside.worker.z;
    expect(outsideDistance).toBeCloseTo(4.2 * dt * steps, 4);
    expect(insideDistance).toBeCloseTo(outsideDistance / 2, 4);
  });

  it('keeps the worker walking through the full wheat field depth without ejecting', () => {
    const state = withChickenArea(createInitialState());
    // Start deep in the field (top row) and walk south through every row.
    const deep = place(state, { x: 5, z: FARM_LAYOUT.wheatField.minZ + 0.1 });
    const next = stepSimulation(
      deep,
      { move: { x: 0, z: 1 } },
      clockConfig.maxStepSeconds,
    );
    expect(next.worker.isMoving).toBe(true);
    expect(next.worker.z).toBeGreaterThan(deep.worker.z);
    expect(next.worker.z).toBeLessThan(FARM_LAYOUT.wheatField.maxZ);
    expect(next.worker.target).toBeNull();
  });

  it('ticks the request-truck cooldown down every tick, clamped at zero', () => {
    const state = withChickenArea(createInitialState());
    const cooling: GameState = { ...state, requestTruckCooldown: 1 };
    const halfway = stepMany(cooling, 0.5);
    expect(halfway.requestTruckCooldown).toBeCloseTo(0.5, 5);
    const done = stepMany(halfway, 2);
    expect(done.requestTruckCooldown).toBe(0);
    expect(stepMany(done, 1).requestTruckCooldown).toBe(0);
  });

  it('sleeps through the night only in the evening, waking at morning', () => {
    const state = withChickenArea(createInitialState());
    const evening: GameState = {
      ...state,
      timeOfDay: 0.8,
    };
    const slept = sleepThroughNight(evening);
    expect(slept.timeOfDay).toBeCloseTo(clockConfig.phases.dawn, 6);
    expect(slept.day).toBe(evening.day + 1);
    expect(getQueueCustomers(slept.market.customers)).toHaveLength(0);

    const daytime: GameState = { ...state, timeOfDay: 0.5 };
    expect(sleepThroughNight(daytime)).toBe(daytime);
  });
});

describe('egg tower stacked loans', () => {
  it('starts with no loans and can take up to three offers once each', () => {
    const state = withChickenArea(createInitialState());
    expect(state.loans).toEqual([]);
    const small = takeLoan(state, 'small');
    const medium = takeLoan(small, 'medium');
    const large = takeLoan(medium, 'large');
    expect(large.loans.map((loan) => loan.id)).toEqual([
      'small',
      'medium',
      'large',
    ]);
    expect(large.coins).toBe(11_050);
    // Re-taking the same offer or a fourth loan is a no-op.
    expect(takeLoan(large, 'small')).toBe(large);
  });

  it('garnishes every unpaid stacked loan from a sale', () => {
    const state = withChickenArea(createInitialState());
    const derived = getDerivedStats(state.purchases);
    const stacked: GameState = {
      ...takeLoan(takeLoan(state, 'small'), 'medium'),
      coins: 0,
      worker: { ...state.worker, carriedRaw: derived.customerDemand + 2 },
    };
    const near = place(stacked, STATION_POINTS.stand);
    const next = stepSimulation(near, IDLE_INPUT, clockConfig.maxStepSeconds);
    const gross = derived.customerDemand * economyConfig.prices.rawEgg;
    const smallGarnish = roundCurrency(gross * 0.15);
    const mediumGarnish = roundCurrency((gross - smallGarnish) * 0.25);
    const total = roundCurrency(smallGarnish + mediumGarnish);
    expect(next.loans[0]?.paid).toBeCloseTo(smallGarnish, 2);
    expect(next.loans[1]?.paid).toBeCloseTo(mediumGarnish, 2);
    expect(next.coins).toBeCloseTo(gross - total, 2);
    expect(getTotalLoanRemaining(next)).toBeCloseTo(4_000 - total, 2);
  });
});
