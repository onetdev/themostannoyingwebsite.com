import {
  AUTOMATION_DEFINITIONS,
  EGG_TOWER_MAX_UPGRADE_LEVEL,
  FARM_LAYOUT,
  getDerivedStats,
  getUpgradeCost,
  MAX_STEP_SECONDS,
} from './config';
import {
  buyUpgrade,
  canUnlockAutomation,
  createInitialState,
  setWorkerTarget,
  stepSimulation,
  unlockAutomation,
} from './simulation';
import type { GameState, Vec2 } from './types';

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

describe('egg tower simulation', () => {
  it('starts with one coin-free farm, two active coops and a waiting customer', () => {
    const state = createInitialState();

    expect(state.coins).toBe(0);
    expect(state.coops.filter((coop) => coop.unlocked)).toHaveLength(2);
    expect(state.market.customer.waiting).toBe(true);
    expect(state.market.customer.remaining).toBe(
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

  it('leaves locked coops idle until a coop upgrade unlocks them', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    expect(derived.activeCoopCount).toBe(2);

    const idle = stepMany(state, 30);
    expect(idle.coops[2]?.eggs).toBe(0);
    expect(idle.stats.eggsLaid).toBeLessThanOrEqual(derived.coopCapacity * 2);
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

    expect(target.worker.target?.x).toBeLessThanOrEqual(9.2);
    expect(target.worker.target?.z).toBeGreaterThanOrEqual(-6.2);

    const moved = stepMany(target, 30);
    expect(moved.worker.x).toBeLessThanOrEqual(9.2);
    expect(moved.worker.z).toBeGreaterThanOrEqual(-6.2);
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
      placeWorker(carrying, FARM_LAYOUT.kitchen),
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
    const near = placeWorker(setup, FARM_LAYOUT.kitchen);
    const next = stepSimulation(near, IDLE_INPUT, MAX_STEP_SECONDS);

    expect(next.worker.carriedCooked).toBe(2);
    expect(next.kitchen.cooked).toBe(0);
  });

  it('sells cooked eggs before raw eggs at the market', () => {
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
    expect(next.coins).toBe(derived.cookedPrice + derived.rawPrice * 2);
    expect(next.market.customer.remaining).toBe(derived.customerDemand - 3);
  });

  it('finishes a customer order and brings the next customer after a pause', () => {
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

    expect(served.market.customer.waiting).toBe(false);
    expect(served.stats.customersServed).toBe(1);
    expect(served.worker.carriedRaw).toBe(
      carrying.worker.carriedRaw - derived.customerDemand,
    );

    const walkedAway = placeWorker(served, { x: 0, z: 0 });
    const later = stepMany(walkedAway, derived.customerPause + 0.2);
    expect(later.market.customer.waiting).toBe(true);
    expect(later.market.customer.id).toBe(served.market.customer.id + 1);
    expect(later.market.customer.remaining).toBe(derived.customerDemand);
  });

  it('prices upgrades by level and refuses purchases without enough coins', () => {
    const state = createInitialState();
    const cost = getUpgradeCost('worker', 1);

    expect(buyUpgrade(state, 'worker')).toBe(state);

    const bought = buyUpgrade(withCoins(state, cost), 'worker');
    expect(bought.upgrades.worker).toBe(2);
    expect(bought.coins).toBe(0);
    expect(bought.stats.upgradesBought).toBe(1);
    expect(getUpgradeCost('worker', 2)).toBeGreaterThan(cost);
  });

  it('keeps two coops at level two and unlocks the third coop at level three', () => {
    const state = createInitialState();
    const first = buyUpgrade(
      withCoins(state, getUpgradeCost('coop', 1)),
      'coop',
    );
    expect(first.coops.filter((coop) => coop.unlocked)).toHaveLength(2);

    const second = buyUpgrade(
      withCoins(first, getUpgradeCost('coop', 2)),
      'coop',
    );
    expect(second.coops.filter((coop) => coop.unlocked)).toHaveLength(3);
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

  it('gates automation behind both coins and its progress requirement', () => {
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
    const derived = getDerivedStats(state.upgrades);
    const ready: GameState = {
      ...state,
      automation: { ...state.automation, autoCollector: true },
      coops: state.coops.map((coop) => ({
        ...coop,
        eggs: coop.unlocked ? 2 : 0,
      })),
    };
    const next = stepMany(ready, derived.autoCollectorInterval + 0.2);

    expect(next.kitchen.raw).toBeGreaterThan(0);
    expect(next.stats.eggsCollected).toBeGreaterThan(0);
  });

  it('lets auto cook run while the worker is away from the kitchen', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const setup: GameState = {
      ...state,
      automation: { ...state.automation, autoCook: true },
      kitchen: { raw: 3, cooked: 0, cookTimer: 0 },
    };
    const away = placeWorker(setup, { x: 0, z: 0 });
    const next = stepMany(away, derived.cookDuration * 2.1);

    expect(next.kitchen.cooked).toBeGreaterThanOrEqual(2);
    expect(next.stats.eggsCooked).toBeGreaterThanOrEqual(2);
  });

  it('uses the market runner to sell stored eggs automatically', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const setup: GameState = {
      ...state,
      automation: { ...state.automation, marketRunner: true },
      kitchen: { raw: 2, cooked: 2, cookTimer: 0 },
    };
    const away = placeWorker(setup, { x: 0, z: 0 });
    const next = stepMany(away, derived.marketRunnerInterval + 0.2);

    expect(next.stats.eggsSold).toBeGreaterThan(0);
    expect(next.coins).toBeGreaterThan(0);
  });
});
