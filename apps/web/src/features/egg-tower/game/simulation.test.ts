import {
  AUTOMATION_DEFINITIONS,
  CUSTOMER_EXIT,
  DAY_SECONDS,
  EGG_TOWER_MAX_UPGRADE_LEVEL,
  FARM_LAYOUT,
  getCoopPlotCost,
  getDerivedStats,
  getUpgradeCost,
  HEN_COST,
  LOAN_PRINCIPAL,
  MAX_STEP_SECONDS,
  QUEUE_STAND,
  RAW_EGG_PRICE,
} from './config';
import { getFeedCostPerMinute, getPayrollPerMinute } from './economy';
import { getFrontCustomer, getQueueCustomers } from './sim-customers';
import {
  buyCoopPlot,
  buyHen,
  buyUpgrade,
  canBuyCoopPlot,
  canBuyHen,
  canUnlockAutomation,
  createInitialState,
  setWorkerTarget,
  stepSimulation,
  unlockAutomation,
} from './simulation';
import {
  getPurchaseStations,
  PURCHASE_PAD_POSITIONS,
  updatePurchaseBanks,
} from './stations';
import type {
  CustomerState,
  GameState,
  MarketState,
  SimulationEvent,
  Vec2,
} from './types';

const IDLE_INPUT = { move: { x: 0, z: 0 } };

function stepMany(
  state: GameState,
  seconds: number,
  input = IDLE_INPUT,
): GameState {
  const steps = Math.ceil(seconds / MAX_STEP_SECONDS);
  let current = state;
  for (let i = 0; i < steps; i += 1) {
    current = stepSimulation(current, input, seconds / steps);
  }
  return current;
}

function placeWorker(state: GameState, point: Vec2): GameState {
  return {
    ...state,
    worker: { ...state.worker, x: point.x, z: point.z },
  };
}

function withCoins(state: GameState, coins: number): GameState {
  return { ...state, coins };
}

function withLoanPaidFully(state: GameState): GameState {
  return {
    ...state,
    loan: {
      remaining: 0,
      paid: LOAN_PRINCIPAL,
      milestonesReached: 4,
    },
  };
}

function firstCoop(state: GameState) {
  const coop = state.coops[0];
  if (!coop) {
    throw new Error('expected a first coop');
  }
  return coop;
}

describe('egg tower simulation', () => {
  it('starts with a first coop, two hens, no cash and a waiting customer', () => {
    const state = createInitialState();
    const front = getFrontCustomer(state.market);

    expect(state.coins).toBe(0);
    expect(state.loan.remaining).toBe(LOAN_PRINCIPAL);
    expect(state.coops.filter((coop) => coop.unlocked)).toHaveLength(1);
    expect(state.coops[0]?.hens).toBe(2);
    expect(front?.phase).toBe('waiting');
    expect(front?.remaining).toBe(
      getDerivedStats(state.upgrades).customerDemand,
    );
  });

  it('caps a single step and ignores non-positive deltas', () => {
    const state = createInitialState();

    expect(stepSimulation(state, IDLE_INPUT, 0)).toBe(state);
    expect(stepSimulation(state, IDLE_INPUT, -1)).toBe(state);

    const stepped = stepSimulation(state, IDLE_INPUT, 5);
    expect(stepped.elapsed).toBeCloseTo(MAX_STEP_SECONDS);
  });

  it('lays eggs over time up to coop capacity', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const afterOne = stepMany(state, derived.coopLayInterval + 0.2);

    expect(afterOne.stats.eggsLaid).toBeGreaterThanOrEqual(2);
    expect(afterOne.coops[0]?.eggs).toBeGreaterThan(state.coops[0]?.eggs ?? 0);

    const full = stepMany(afterOne, derived.coopLayInterval * 20);
    expect(full.coops[0]?.eggs).toBeLessThanOrEqual(derived.coopCapacity);
    expect(full.coops[0]?.eggs).toBe(derived.coopCapacity);
  });

  it('keeps locked plots idle until they are unlocked', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    expect(state.coops.filter((coop) => coop.unlocked)).toHaveLength(1);

    const idle = stepMany(state, 30);
    expect(idle.coops[1]?.eggs).toBe(0);
    expect(idle.coops[1]?.hens).toBe(0);
    expect(idle.stats.eggsLaid).toBeLessThanOrEqual(
      derived.coopCapacity * derived.henCapacity,
    );
  });

  it('moves the worker toward a tap target and stops there', () => {
    const state = createInitialState();
    let moved = setWorkerTarget(state, { x: 3, z: 0 });
    moved = stepMany(moved, 3);

    expect(moved.worker.x).toBeCloseTo(3, 1);
    expect(moved.worker.z).toBe(0);
    expect(moved.worker.target).toBeNull();
    expect(moved.worker.isMoving).toBe(false);
  });

  it('clamps tap targets and worker movement to the farm bounds', () => {
    const state = createInitialState();
    const target = setWorkerTarget(state, { x: 500, z: -500 });

    expect(target.worker.target?.x).toBeLessThanOrEqual(11);
    expect(target.worker.target?.z).toBeGreaterThanOrEqual(-6.4);

    const moved = stepMany(target, 30);
    expect(moved.worker.x).toBeLessThanOrEqual(11);
    expect(moved.worker.z).toBeGreaterThanOrEqual(-6.4);
  });

  it('cannot walk through a coop building with keyboard movement', () => {
    const state = createInitialState();
    const coop = firstCoop(state);
    const fromLeft = {
      ...state,
      worker: { ...state.worker, x: coop.x - 1.7, z: coop.z },
    };
    const moved = stepMany(fromLeft, 3, { move: { x: 1, z: 0 } });

    // Coop 1 is 2.3 wide (plus worker radius); the worker must stop before
    // entering the building rather than pass through it.
    expect(moved.worker.x).toBeLessThan(coop.x - 1.15 - 0.3);
    expect(moved.worker.x).toBeGreaterThan(fromLeft.worker.x);
  });

  it('cannot target a point inside a building', () => {
    const state = createInitialState();
    const target = setWorkerTarget(state, {
      x: FARM_LAYOUT.kitchen.x,
      z: FARM_LAYOUT.kitchen.z,
    });

    expect(
      Math.abs((target.worker.target?.x ?? 0) - FARM_LAYOUT.kitchen.x) > 1 ||
        Math.abs((target.worker.target?.z ?? 0) - FARM_LAYOUT.kitchen.z) > 1,
    ).toBe(true);
  });

  it('collects eggs automatically near a coop up to carrying capacity', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const fullCoops: GameState = {
      ...state,
      coops: state.coops.map((coop) => ({
        ...coop,
        eggs: coop.unlocked ? derived.coopCapacity : 0,
      })),
    };

    const near = placeWorker(fullCoops, FARM_LAYOUT.coops[0] ?? { x: 0, z: 0 });
    const collected = stepSimulation(near, IDLE_INPUT, MAX_STEP_SECONDS);

    expect(collected.worker.carriedRaw).toBe(derived.coopCapacity);
    expect(collected.stats.eggsCollected).toBe(derived.coopCapacity);
    expect(collected.coops[0]?.eggs).toBe(0);
  });

  it('stops collecting once the worker is at capacity', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const overfilled: GameState = {
      ...state,
      worker: { ...state.worker, carriedRaw: derived.capacity },
      coops: state.coops.map((coop) => ({
        ...coop,
        eggs: coop.unlocked ? 2 : 0,
      })),
    };
    const near = placeWorker(
      overfilled,
      FARM_LAYOUT.coops[0] ?? { x: 0, z: 0 },
    );
    const next = stepSimulation(near, IDLE_INPUT, MAX_STEP_SECONDS);

    expect(next.worker.carriedRaw).toBe(derived.capacity);
    expect(next.coops[0]?.eggs).toBe(2);
  });

  it('deposits raw eggs at the kitchen and cooks only while present', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const carrying: GameState = {
      ...state,
      worker: { ...state.worker, carriedRaw: 2 },
    };

    const away = stepMany(
      placeWorker(carrying, { x: 0, z: 0 }),
      derived.cookDuration * 2,
    );
    expect(away.kitchen.raw).toBe(0);
    expect(away.kitchen.cooked).toBe(0);

    const atKitchen = stepSimulation(
      placeWorker(carrying, {
        x: FARM_LAYOUT.kitchen.x + 2.4,
        z: FARM_LAYOUT.kitchen.z,
      }),
      IDLE_INPUT,
      MAX_STEP_SECONDS,
    );
    expect(atKitchen.worker.carriedRaw).toBe(0);
    expect(atKitchen.kitchen.raw).toBe(2);

    const cooked = stepMany(atKitchen, derived.cookDuration * 1.1);
    expect(cooked.worker.carriedCooked).toBeGreaterThanOrEqual(1);
    expect(cooked.stats.eggsCooked).toBeGreaterThanOrEqual(1);
  });

  it('picks up cooked eggs from the kitchen when there is basket space', () => {
    const state = createInitialState();
    const setup: GameState = {
      ...state,
      kitchen: { raw: 0, cooked: 2, cookTimer: 0 },
    };
    const near = placeWorker(setup, {
      x: FARM_LAYOUT.kitchen.x + 2.4,
      z: FARM_LAYOUT.kitchen.z,
    });
    const next = stepSimulation(near, IDLE_INPUT, MAX_STEP_SECONDS);

    expect(next.worker.carriedCooked).toBe(2);
    expect(next.kitchen.cooked).toBe(0);
  });

  it('sells cooked eggs before raw eggs at the stall and garnishes the loan', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const carrying: GameState = {
      ...state,
      worker: {
        ...state.worker,
        carriedRaw: 2,
        carriedCooked: 1,
      },
    };
    const near = placeWorker(carrying, FARM_LAYOUT.market);
    const next = stepSimulation(near, IDLE_INPUT, MAX_STEP_SECONDS);

    expect(next.worker.carriedCooked).toBe(0);
    expect(next.worker.carriedRaw).toBe(0);
    expect(next.stats.eggsSold).toBe(3);
    const gross = derived.cookedPrice + derived.rawPrice * 2;
    const garnish = Math.round(gross * 0.25 * 100) / 100;
    expect(next.loan.paid).toBeCloseTo(garnish);
    expect(next.coins).toBeCloseTo(gross - garnish);
    expect(next.stats.customersServed).toBe(1);
    expect(getFrontCustomer(next.market)).toBeNull();
  });

  it('finishes a customer order and the served customer walks away', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const carrying: GameState = {
      ...state,
      worker: {
        ...state.worker,
        carriedRaw: derived.customerDemand + 2,
      },
    };
    const near = placeWorker(carrying, FARM_LAYOUT.market);
    const served = stepSimulation(near, IDLE_INPUT, MAX_STEP_SECONDS);
    const leaving = served.market.customers.find((c) => c.id === 1);

    expect(leaving?.phase).toBe('leaving');
    expect(leaving?.served).toBe(true);
    expect(served.stats.customersServed).toBe(1);
    expect(served.worker.carriedRaw).toBe(
      carrying.worker.carriedRaw - derived.customerDemand,
    );

    const walkedAway = placeWorker(served, { x: 0, z: 1.2 });
    const later = stepMany(walkedAway, 8);
    expect(later.market.customers.some((c) => c.phase === 'leaving')).toBe(
      false,
    );
  });

  it('spawns queued customers who walk to a slot and wait in order', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const next = stepMany(state, derived.customerSpawnMin + 0.1);
    const queued = getQueueCustomers(next.market.customers);

    expect(queued.length).toBeGreaterThanOrEqual(2);
    const newest = queued[queued.length - 1];
    expect(newest?.phase).toBe('walking');

    const settled = stepMany(next, 6);
    const settledQueue = getQueueCustomers(settled.market.customers);
    expect(settledQueue.every((c) => c.phase === 'waiting')).toBe(true);
    expect(settledQueue.map((c) => c.id)).toEqual(
      [...settledQueue.map((c) => c.id)].sort((a, b) => a - b),
    );
  });

  it('caps the queue at the derived queue capacity', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const many = stepMany(state, 30);
    const queued = getQueueCustomers(many.market.customers);

    expect(queued.length).toBeLessThanOrEqual(derived.queueCapacity);
  });

  it('applies a bonus for star customers and gives extra profit', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const starCustomer: CustomerState = {
      ...(state.market.customers[0] as CustomerState),
      isStar: true,
    };
    const market: MarketState = {
      ...state.market,
      customers: [starCustomer],
    };
    const carrying: GameState = {
      ...state,
      market,
      worker: {
        ...state.worker,
        carriedRaw: derived.customerDemand + 2,
      },
    };
    const near = placeWorker(carrying, FARM_LAYOUT.market);
    const next = stepSimulation(near, IDLE_INPUT, MAX_STEP_SECONDS);

    const gross = derived.customerDemand * derived.rawPrice * 2;
    const garnish = Math.round(gross * 0.25 * 100) / 100;
    expect(next.loan.paid).toBeCloseTo(garnish);
    expect(next.coins).toBeCloseTo(gross - garnish);
    expect(next.stats.customersServed).toBe(1);
  });

  it('lets impatient customers get mad and walk away', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const angry = stepMany(state, derived.customerPatience + 0.2);
    const front = angry.market.customers.find((c) => c.id === 1);

    expect(front?.anger).toBeGreaterThanOrEqual(1);
    expect(front?.phase).toBe('leaving');
    expect(angry.stats.customersServed).toBe(0);

    const gone = stepMany(angry, 8);
    expect(gone.market.customers.some((c) => c.id === 1)).toBe(false);
  });

  it('stores spare eggs on the queue stand and sells them at the counter', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const carrying: GameState = {
      ...state,
      worker: {
        ...state.worker,
        carriedRaw: 2,
        carriedCooked: 1,
      },
    };
    // With nobody at the counter, the spare eggs stay on the stand.
    const noCustomer: GameState = {
      ...carrying,
      market: {
        ...carrying.market,
        customers: [],
        nextCustomerTimer: 999,
      },
    };
    const stored = stepSimulation(
      placeWorker(noCustomer, QUEUE_STAND),
      IDLE_INPUT,
      MAX_STEP_SECONDS,
    );
    expect(stored.market.stand.raw).toBe(2);
    expect(stored.market.stand.cooked).toBe(1);
    expect(stored.worker.carriedRaw).toBe(0);
    expect(stored.worker.carriedCooked).toBe(0);

    // A waiting customer at the counter buys straight from the stand.
    const withCustomer: GameState = {
      ...stored,
      worker: { ...stored.worker, x: 0, z: 1.2 },
      market: { ...stored.market, customers: state.market.customers },
    };
    const sold = stepSimulation(
      placeWorker(withCustomer, QUEUE_STAND),
      IDLE_INPUT,
      MAX_STEP_SECONDS,
    );
    expect(sold.stats.eggsSold).toBeGreaterThan(0);
    expect(sold.market.stand.raw + sold.market.stand.cooked).toBeLessThan(
      stored.market.stand.raw + stored.market.stand.cooked,
    );
    expect(derived.customerDemand).toBeGreaterThanOrEqual(3);
  });

  it('caps stand storage at the derived capacity', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const full: GameState = {
      ...state,
      // Remove the waiting customer so eggs stay on the stand instead of selling.
      market: {
        ...state.market,
        customers: [],
        nextCustomerTimer: 999,
        stand: {
          raw: derived.queueStandCapacity,
          cooked: 0,
        },
      },
      worker: {
        ...state.worker,
        carriedRaw: 3,
      },
    };
    const atStand = placeWorker(full, QUEUE_STAND);
    const next = stepSimulation(atStand, IDLE_INPUT, MAX_STEP_SECONDS);

    expect(next.market.stand.raw).toBe(derived.queueStandCapacity);
    expect(next.worker.carriedRaw).toBe(3);
  });

  it('walks leaving customers toward the exit before removing them', () => {
    const state = createInitialState();
    const nearExit: CustomerState = {
      ...(state.market.customers[0] as CustomerState),
      phase: 'leaving',
      x: CUSTOMER_EXIT.x - 0.5,
      z: CUSTOMER_EXIT.z,
    };
    const withLeaver: GameState = {
      ...state,
      market: {
        ...state.market,
        customers: [nearExit],
      },
    };
    const before = stepSimulation(withLeaver, IDLE_INPUT, MAX_STEP_SECONDS);
    expect(before.market.customers).toHaveLength(1);
    expect(before.market.customers[0]?.x).toBeGreaterThan(nearExit.x);
  });

  it('fills a purchase pad bank from the wallet and auto-buys the upgrade', () => {
    const state = createInitialState();
    const pad = PURCHASE_PAD_POSITIONS['upgrade-worker'];
    if (!pad) {
      throw new Error('expected the worker pad');
    }
    const cost = getUpgradeCost('worker', 1);
    const standing = withCoins(
      placeWorker(state, pad),
      // Bank fills at $12/s; give enough cash to complete in one simulated half.
      cost + 5,
    );

    const next = stepMany(standing, Math.ceil(cost / 12) + 1);
    expect(next.upgrades.worker).toBe(2);
    // Leftover wallet cash can immediately start banking the next level.
    expect(
      next.coins + (next.purchaseBanks['upgrade-worker'] ?? 0),
    ).toBeCloseTo(standing.coins - cost, 1);
  });

  it('shows locked coop plot outlines and unlocks one when its bank fills', () => {
    const state = createInitialState();
    const stations = getPurchaseStations(state);
    const plot = stations.find((station) => station.id === 'plot-1');
    expect(plot).toBeDefined();
    if (!plot) {
      return;
    }
    const rich = withCoins(placeWorker(state, plot), plot.cost + 5);
    const next = stepMany(rich, Math.ceil(plot.cost / 12) + 1);

    expect(next.coops[1]?.unlocked).toBe(true);
    expect(next.coops[1]?.hens).toBe(1);
    expect(next.coops[1]?.bank).toBe(0);
  });

  it('banks partial funds on a pad when the wallet runs out first', () => {
    const state = createInitialState();
    const pad = PURCHASE_PAD_POSITIONS['upgrade-worker'];
    if (!pad) {
      throw new Error('expected the worker pad');
    }
    const poor = withCoins(placeWorker(state, pad), 5);
    const next = stepMany(poor, 1);

    expect(next.coins).toBeGreaterThanOrEqual(0);
    expect(next.coins).toBeLessThanOrEqual(0.01);
    expect(next.purchaseBanks['upgrade-worker']).toBeCloseTo(5, 1);
    expect(next.upgrades.worker).toBe(1);
    expect(updatePurchaseBanks).toBeDefined();
  });

  it('prices upgrades by level and refuses purchases without enough cash', () => {
    const state = createInitialState();
    const cost = getUpgradeCost('worker', 1);

    expect(buyUpgrade(state, 'worker')).toBe(state);

    const bought = buyUpgrade(withCoins(state, cost), 'worker');
    expect(bought.upgrades.worker).toBe(2);
    expect(bought.coins).toBe(0);
    expect(bought.stats.upgradesBought).toBe(1);
    expect(getUpgradeCost('worker', 2)).toBeGreaterThan(cost);
  });

  it('unlocks coop plots one at a time along the plot cost ladder', () => {
    const state = createInitialState();

    expect(canBuyCoopPlot(state, 1)).toBe(false);
    expect(buyCoopPlot(state, 1)).toBe(state);

    const plotOneCost = getCoopPlotCost(1) ?? 0;
    const unlocked = buyCoopPlot(withCoins(state, plotOneCost), 1);
    expect(unlocked.coins).toBe(0);
    expect(unlocked.coops.filter((coop) => coop.unlocked)).toHaveLength(2);
    expect(unlocked.coops[1]?.hens).toBe(1);

    // Plot 1 is part of the starting farm and cannot be bought again.
    const rich = withCoins(unlocked, 10_000);
    expect(buyCoopPlot(rich, 0)).toBe(rich);
  });

  it('buys hens up to the derived hen capacity of each coop', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const coop = firstCoop(state);
    const rich = withCoins(state, HEN_COST * 10);

    let next = rich;
    for (let i = coop.hens; i < derived.henCapacity; i += 1) {
      expect(canBuyHen(next, 0)).toBe(true);
      next = buyHen(next, 0);
    }
    expect(next.coops[0]?.hens).toBe(derived.henCapacity);
    expect(canBuyHen(next, 0)).toBe(false);
    expect(buyHen(next, 0)).toBe(next);
    expect(canBuyHen(state, 1)).toBe(false);
  });

  it('stops buying upgrades at the maximum level', () => {
    const state = createInitialState();
    const maxed = {
      ...state,
      coins: 1_000_000,
      upgrades: { ...state.upgrades, worker: EGG_TOWER_MAX_UPGRADE_LEVEL },
    };

    expect(buyUpgrade(maxed, 'worker')).toBe(maxed);
  });

  it('gates automation behind both cash and its progress requirement', () => {
    const state = createInitialState();
    const definition = AUTOMATION_DEFINITIONS.autoCollector;
    const richButNew = withCoins(state, definition.cost + 10);

    expect(canUnlockAutomation(richButNew, 'autoCollector')).toBe(false);
    expect(unlockAutomation(richButNew, 'autoCollector')).toBe(richButNew);

    const qualified = withCoins(
      {
        ...state,
        stats: {
          ...state.stats,
          eggsCollected: definition.requirement.target,
        },
      },
      definition.cost + 10,
    );
    const unlocked = unlockAutomation(qualified, 'autoCollector');

    expect(unlocked.automation.autoCollector).toBe(true);
    expect(unlocked.coins).toBe(10);
  });

  it('moves eggs into the kitchen with the auto collector without the worker', () => {
    const state = createInitialState();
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
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const setup: GameState = {
      ...state,
      automation: { ...state.automation, autoCook: true },
      kitchen: { raw: 3, cooked: 0, cookTimer: 0 },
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
    const away = placeWorker(withCook, { x: 0, z: 1.2 });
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

  it('uses the market runner to sell stored eggs automatically', () => {
    const state = createInitialState();
    const setup: GameState = {
      ...state,
      automation: { ...state.automation, marketRunner: true },
      kitchen: { raw: 2, cooked: 2, cookTimer: 0 },
    };
    const away = placeWorker(setup, { x: 0, z: 1.2 });
    const next = stepMany(away, 16);

    expect(next.stats.eggsSold).toBeGreaterThan(0);
    expect(next.coins + next.loan.paid).toBeGreaterThan(0);
  });

  it('garnishes sales until the loan is paid and then keeps 100%', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const carrying: GameState = {
      ...state,
      worker: {
        ...state.worker,
        carriedRaw: derived.customerDemand + 2,
      },
    };
    const near = placeWorker(carrying, FARM_LAYOUT.market);
    const garnished = stepSimulation(near, IDLE_INPUT, MAX_STEP_SECONDS);
    expect(garnished.loan.paid).toBeGreaterThan(0);
    expect(garnished.coins).toBeLessThan(
      garnished.stats.coinsEarned + garnished.loan.paid + 0.01,
    );

    const paidOff = withLoanPaidFully(garnished);
    const sold = stepSimulation(
      placeWorker(
        {
          ...paidOff,
          worker: {
            ...paidOff.worker,
            carriedRaw: derived.customerDemand + 2,
          },
          market: { ...paidOff.market, customers: state.market.customers },
        },
        FARM_LAYOUT.market,
      ),
      IDLE_INPUT,
      MAX_STEP_SECONDS,
    );
    const gross = derived.customerDemand * RAW_EGG_PRICE;
    expect(sold.loan.paid).toBe(LOAN_PRINCIPAL);
    expect(sold.loan.remaining).toBe(0);
    expect(sold.coins).toBeCloseTo(paidOff.coins + gross, 1);
  });

  it('reports loan milestones as they are reached', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const rich: GameState = {
      ...state,
      loan: { remaining: 4_500, paid: 20_500, milestonesReached: 2 },
      worker: { ...state.worker, carriedRaw: derived.customerDemand + 2 },
    };
    const events: SimulationEvent[] = [];
    stepSimulation(
      placeWorker(rich, FARM_LAYOUT.market),
      IDLE_INPUT,
      MAX_STEP_SECONDS,
      events,
    );
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'loan-milestone' }),
    );
  });

  it('charges daily feed and wages, pausing staff when wages go unpaid', () => {
    const state = createInitialState();
    const poor = {
      ...state,
      coins: 0,
      automation: { ...state.automation, autoCook: true, marketRunner: true },
    };
    expect(getFeedCostPerMinute(poor)).toBeGreaterThan(0);
    expect(getPayrollPerMinute(poor)).toBeGreaterThan(0);

    const next = stepMany(poor, DAY_SECONDS + 0.2);
    expect(next.accounting.feedUnpaid).toBe(true);
    expect(next.accounting.payrollUnpaid).toBe(true);
    expect(next.accounting.missedPayments).toBe(1);
    expect(next.gameOver).toBe(false);

    const funded = {
      ...poor,
      coins: 10,
      kitchen: { raw: 3, cooked: 0, cookTimer: 0 },
    };
    const charged = stepMany(funded, DAY_SECONDS);
    expect(charged.accounting.feedUnpaid).toBe(false);
    expect(charged.accounting.missedPayments).toBe(0);
    expect(charged.coins).toBeLessThan(10);
  });

  it('ends the run after two consecutive missed daily payments', () => {
    const state = createInitialState();
    const poor: GameState = {
      ...state,
      coins: 0,
      automation: { ...state.automation, autoCook: true },
    };

    const firstMiss = stepMany(poor, DAY_SECONDS + 0.2);
    expect(firstMiss.gameOver).toBe(false);
    expect(firstMiss.accounting.missedPayments).toBe(1);

    const secondMiss = stepMany(firstMiss, DAY_SECONDS);
    expect(secondMiss.accounting.missedPayments).toBe(2);
    expect(secondMiss.gameOver).toBe(true);

    // Once game over is set the simulation stops advancing.
    const frozen = stepMany(secondMiss, 1);
    expect(frozen.elapsed).toBe(secondMiss.elapsed);
  });

  it('resets the missed-payment streak when the next daily charge is covered', () => {
    const state = createInitialState();
    const poor: GameState = {
      ...state,
      coins: 0,
      automation: { ...state.automation, autoCook: true },
    };
    const firstMiss = stepMany(poor, DAY_SECONDS + 0.2);
    expect(firstMiss.accounting.missedPayments).toBe(1);

    const recovered: GameState = {
      ...firstMiss,
      coins: 20,
    };
    const nextDay = stepMany(recovered, DAY_SECONDS);
    expect(nextDay.accounting.missedPayments).toBe(0);
    expect(nextDay.accounting.payrollUnpaid).toBe(false);
    expect(nextDay.gameOver).toBe(false);
  });

  it('emits a sale event with the wallet and loan split', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const carrying: GameState = {
      ...state,
      worker: {
        ...state.worker,
        carriedRaw: derived.customerDemand + 2,
      },
    };
    const events: SimulationEvent[] = [];
    stepSimulation(
      placeWorker(carrying, FARM_LAYOUT.market),
      IDLE_INPUT,
      MAX_STEP_SECONDS,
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
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const fullCoops: GameState = {
      ...state,
      coops: state.coops.map((coop) => ({
        ...coop,
        eggs: coop.unlocked ? derived.coopCapacity : 0,
      })),
    };
    const near = placeWorker(fullCoops, FARM_LAYOUT.coops[0] ?? { x: 0, z: 0 });
    const events: SimulationEvent[] = [];
    stepSimulation(near, IDLE_INPUT, MAX_STEP_SECONDS, events);

    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'egg-transfer',
        toTarget: 'worker',
        cooked: false,
        count: derived.coopCapacity,
      }),
    );
  });

  it('emits transfer events for kitchen deposits and stand drops', () => {
    const state = createInitialState();
    const carrying: GameState = {
      ...state,
      worker: { ...state.worker, carriedRaw: 2 },
    };
    const kitchenEvents: SimulationEvent[] = [];
    stepSimulation(
      placeWorker(carrying, {
        x: FARM_LAYOUT.kitchen.x + 2.4,
        z: FARM_LAYOUT.kitchen.z,
      }),
      IDLE_INPUT,
      MAX_STEP_SECONDS,
      kitchenEvents,
    );
    expect(kitchenEvents).toContainEqual(
      expect.objectContaining({ toTarget: 'kitchen', cooked: false, count: 2 }),
    );

    const noCustomer: GameState = {
      ...carrying,
      market: { ...carrying.market, customers: [], nextCustomerTimer: 999 },
    };
    const standEvents: SimulationEvent[] = [];
    stepSimulation(
      placeWorker(noCustomer, QUEUE_STAND),
      IDLE_INPUT,
      MAX_STEP_SECONDS,
      standEvents,
    );
    expect(standEvents).toContainEqual(
      expect.objectContaining({ toTarget: 'stand', cooked: false, count: 2 }),
    );
  });

  it('records why a customer left the queue', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const served = stepSimulation(
      placeWorker(
        {
          ...state,
          worker: { ...state.worker, carriedRaw: derived.customerDemand + 1 },
        },
        FARM_LAYOUT.market,
      ),
      IDLE_INPUT,
      MAX_STEP_SECONDS,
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
