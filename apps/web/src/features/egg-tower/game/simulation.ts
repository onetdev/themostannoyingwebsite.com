import {
  AUTOMATION_DEFINITIONS,
  type AutomationId,
  CUSTOMER_COLOR_COUNT,
  clampToFarmBounds,
  distanceBetween,
  EGG_TOWER_MAX_UPGRADE_LEVEL,
  FARM_LAYOUT,
  getAutomationRequirementProgress,
  getDerivedStats,
  getUpgradeCost,
  INTERACTION_RADIUS,
  MAX_STEP_SECONDS,
  type UpgradeId,
} from './config';
import { sellToCustomer } from './sim-sales';
import type { CustomerState, GameInput, GameState, Vec2 } from './types';

function createCustomer(state: Pick<GameState, 'upgrades'>): CustomerState {
  const derived = getDerivedStats(state.upgrades);
  return {
    id: 1,
    colorIndex: 0,
    demand: derived.customerDemand,
    remaining: derived.customerDemand,
    waiting: true,
  };
}

export function createInitialState(): GameState {
  const upgrades = { coop: 1, worker: 1, market: 1, kitchen: 1 };
  const derived = getDerivedStats(upgrades);

  return {
    version: 1,
    elapsed: 0,
    coins: 0,
    upgrades,
    automation: {
      autoCollector: false,
      autoCook: false,
      marketRunner: false,
      collectorTimer: 0,
      runnerTimer: 0,
    },
    coops: FARM_LAYOUT.coops.map((coop, index) => ({
      id: coop.id,
      x: coop.x,
      z: coop.z,
      unlocked: index < derived.activeCoopCount,
      eggs: index < derived.activeCoopCount ? 1 : 0,
      layTimer: 0,
    })),
    kitchen: {
      raw: 0,
      cooked: 0,
      cookTimer: 0,
    },
    market: {
      x: FARM_LAYOUT.market.x,
      z: FARM_LAYOUT.market.z,
      customer: createCustomer({ upgrades }),
      nextCustomerTimer: 0,
    },
    worker: {
      x: FARM_LAYOUT.workerStart.x,
      z: FARM_LAYOUT.workerStart.z,
      facing: 0,
      carriedRaw: 0,
      carriedCooked: 0,
      target: null,
      isMoving: false,
    },
    stats: {
      eggsLaid: 0,
      eggsCollected: 0,
      eggsCooked: 0,
      eggsSold: 0,
      coinsEarned: 0,
      upgradesBought: 0,
      customersServed: 0,
    },
  };
}

function moveWorker(
  state: GameState,
  input: GameInput,
  dt: number,
  moveSpeed: number,
): void {
  const worker = state.worker;
  const moveLength = Math.hypot(input.move.x, input.move.z);

  if (moveLength > 0.001) {
    const directionX = input.move.x / moveLength;
    const directionZ = input.move.z / moveLength;
    const step = moveSpeed * dt;
    worker.target = null;
    worker.x += directionX * step;
    worker.z += directionZ * step;
    worker.facing = Math.atan2(directionX, directionZ);
    worker.isMoving = step > 0;
  } else if (worker.target) {
    const target = worker.target;
    const deltaX = target.x - worker.x;
    const deltaZ = target.z - worker.z;
    const distance = Math.hypot(deltaX, deltaZ);
    const step = moveSpeed * dt;

    if (distance <= step || distance < 0.0001) {
      worker.x = target.x;
      worker.z = target.z;
      worker.target = null;
      worker.isMoving = false;
    } else {
      worker.x += (deltaX / distance) * step;
      worker.z += (deltaZ / distance) * step;
      worker.facing = Math.atan2(deltaX, deltaZ);
      worker.isMoving = true;
    }
  } else {
    worker.isMoving = false;
  }

  const clamped = clampToFarmBounds({ x: worker.x, z: worker.z });
  worker.x = clamped.x;
  worker.z = clamped.z;
}

function updateCustomerArrival(state: GameState, dt: number): void {
  const market = state.market;
  if (market.customer.waiting) {
    return;
  }

  market.nextCustomerTimer -= dt;
  if (market.nextCustomerTimer <= 0) {
    const derived = getDerivedStats(state.upgrades);
    const nextColorIndex =
      (market.customer.colorIndex + 1) % CUSTOMER_COLOR_COUNT;
    market.customer = {
      id: market.customer.id + 1,
      colorIndex: nextColorIndex,
      demand: derived.customerDemand,
      remaining: derived.customerDemand,
      waiting: true,
    };
    market.nextCustomerTimer = 0;
  }
}

function updateCoops(state: GameState, dt: number): void {
  const derived = getDerivedStats(state.upgrades);

  for (const coop of state.coops) {
    if (!coop.unlocked) {
      coop.layTimer = 0;
      continue;
    }

    coop.layTimer += dt;
    let laid = 0;
    while (
      coop.layTimer >= derived.coopLayInterval &&
      coop.eggs < derived.coopCapacity &&
      laid < 8
    ) {
      coop.layTimer -= derived.coopLayInterval;
      coop.eggs += 1;
      state.stats.eggsLaid += 1;
      laid += 1;
    }

    if (coop.eggs >= derived.coopCapacity) {
      coop.layTimer = Math.min(coop.layTimer, derived.coopLayInterval);
    }
  }
}

function runCollectorPass(state: GameState, batch: number): number {
  const room =
    getDerivedStats(state.upgrades).kitchenRawCapacity - state.kitchen.raw;
  if (room <= 0) {
    return 0;
  }

  let moved = 0;
  let space = room;
  for (const coop of state.coops) {
    if (moved >= batch || space <= 0) {
      break;
    }
    if (!coop.unlocked || coop.eggs <= 0) {
      continue;
    }

    const take = Math.min(coop.eggs, space, batch - moved);
    if (take > 0) {
      coop.eggs -= take;
      state.kitchen.raw += take;
      space -= take;
      moved += take;
      state.stats.eggsCollected += take;
    }
  }
  return moved;
}

function updateAutoCollector(state: GameState, dt: number): void {
  if (!state.automation.autoCollector) {
    state.automation.collectorTimer = 0;
    return;
  }

  const derived = getDerivedStats(state.upgrades);
  state.automation.collectorTimer += dt;
  let runs = 0;

  while (
    state.automation.collectorTimer >= derived.autoCollectorInterval &&
    runs < 4
  ) {
    const moved = runCollectorPass(state, derived.autoCollectorBatch);
    if (moved === 0) {
      state.automation.collectorTimer = Math.min(
        state.automation.collectorTimer,
        derived.autoCollectorInterval,
      );
      return;
    }
    state.automation.collectorTimer -= derived.autoCollectorInterval;
    runs += 1;
  }
}

function collectFromNearbyCoops(
  state: GameState,
  capacity: number,
  nearCoop: (coop: { x: number; z: number }) => boolean,
): void {
  const worker = state.worker;

  for (const coop of state.coops) {
    if (!coop.unlocked || coop.eggs <= 0 || !nearCoop(coop)) {
      continue;
    }

    const space = capacity - worker.carriedRaw - worker.carriedCooked;
    if (space <= 0) {
      break;
    }

    const take = Math.min(space, coop.eggs);
    if (take > 0) {
      coop.eggs -= take;
      worker.carriedRaw += take;
      state.stats.eggsCollected += take;
    }
  }
}

function visitKitchen(state: GameState, capacity: number): void {
  const worker = state.worker;
  const derived = getDerivedStats(state.upgrades);

  const rawSpace = Math.max(0, derived.kitchenRawCapacity - state.kitchen.raw);
  const deposit = Math.min(worker.carriedRaw, rawSpace);
  if (deposit > 0) {
    worker.carriedRaw -= deposit;
    state.kitchen.raw += deposit;
  }

  const carrySpace = capacity - worker.carriedRaw - worker.carriedCooked;
  const pickup = Math.min(Math.max(0, carrySpace), state.kitchen.cooked);
  if (pickup > 0) {
    state.kitchen.cooked -= pickup;
    worker.carriedCooked += pickup;
  }
}

function updateWorkerInteractions(state: GameState): {
  nearKitchen: boolean;
} {
  const derived = getDerivedStats(state.upgrades);
  const workerPosition: Vec2 = { x: state.worker.x, z: state.worker.z };
  const nearKitchen =
    distanceBetween(workerPosition, FARM_LAYOUT.kitchen) <=
    INTERACTION_RADIUS.kitchen;
  const nearMarket =
    distanceBetween(workerPosition, FARM_LAYOUT.market) <=
    INTERACTION_RADIUS.market;

  collectFromNearbyCoops(
    state,
    derived.capacity,
    (coop) => distanceBetween(workerPosition, coop) <= INTERACTION_RADIUS.coop,
  );

  if (nearKitchen) {
    visitKitchen(state, derived.capacity);
  }

  if (nearMarket) {
    sellToCustomer(state, 'worker', derived.capacity);
  }

  return { nearKitchen };
}

function updateKitchen(
  state: GameState,
  dt: number,
  nearKitchen: boolean,
): void {
  const derived = getDerivedStats(state.upgrades);
  const canCook = state.automation.autoCook || nearKitchen;
  const hasRoom =
    state.kitchen.raw > 0 &&
    state.kitchen.cooked < derived.kitchenCookedCapacity;

  if (!canCook || !hasRoom) {
    if (!hasRoom) {
      state.kitchen.cookTimer = 0;
    }
    return;
  }

  state.kitchen.cookTimer += dt;
  let cooked = 0;

  while (
    state.kitchen.cookTimer >= derived.cookDuration &&
    state.kitchen.raw > 0 &&
    state.kitchen.cooked < derived.kitchenCookedCapacity &&
    cooked < 8
  ) {
    state.kitchen.cookTimer -= derived.cookDuration;
    state.kitchen.raw -= 1;
    state.kitchen.cooked += 1;
    state.stats.eggsCooked += 1;
    cooked += 1;
  }
}

function updateMarketRunner(state: GameState, dt: number): void {
  if (!state.automation.marketRunner) {
    state.automation.runnerTimer = 0;
    return;
  }

  const derived = getDerivedStats(state.upgrades);
  state.automation.runnerTimer += dt;
  let runs = 0;

  while (
    state.automation.runnerTimer >= derived.marketRunnerInterval &&
    runs < 4
  ) {
    const sold = sellToCustomer(state, 'runner', derived.marketRunnerBatch);
    if (sold) {
      state.automation.runnerTimer -= derived.marketRunnerInterval;
      runs += 1;
    } else {
      state.automation.runnerTimer = Math.min(
        state.automation.runnerTimer,
        derived.marketRunnerInterval,
      );
      break;
    }
  }
}

export function stepSimulation(
  state: GameState,
  input: GameInput,
  deltaSeconds: number,
): GameState {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
    return state;
  }

  const dt = Math.min(deltaSeconds, MAX_STEP_SECONDS);
  const derived = getDerivedStats(state.upgrades);
  const next: GameState = {
    ...state,
    elapsed: state.elapsed + dt,
    automation: { ...state.automation },
    coops: state.coops.map((coop) => ({ ...coop })),
    kitchen: { ...state.kitchen },
    market: {
      ...state.market,
      customer: { ...state.market.customer },
    },
    worker: {
      ...state.worker,
      target: state.worker.target ? { ...state.worker.target } : null,
    },
    stats: { ...state.stats },
  };

  moveWorker(next, input, dt, derived.moveSpeed);
  updateCustomerArrival(next, dt);
  updateCoops(next, dt);
  updateAutoCollector(next, dt);
  const { nearKitchen } = updateWorkerInteractions(next);
  updateKitchen(next, dt, nearKitchen);
  updateMarketRunner(next, dt);

  return next;
}

export function setWorkerTarget(state: GameState, target: Vec2): GameState {
  if (!Number.isFinite(target.x) || !Number.isFinite(target.z)) {
    return state;
  }

  return {
    ...state,
    worker: {
      ...state.worker,
      target: clampToFarmBounds(target),
    },
  };
}

export function buyUpgrade(state: GameState, id: UpgradeId): GameState {
  const currentLevel = state.upgrades[id];
  if (currentLevel >= EGG_TOWER_MAX_UPGRADE_LEVEL) {
    return state;
  }

  const cost = getUpgradeCost(id, currentLevel);
  if (state.coins < cost) {
    return state;
  }

  const nextUpgrades = {
    ...state.upgrades,
    [id]: currentLevel + 1,
  };
  const next: GameState = {
    ...state,
    coins: state.coins - cost,
    upgrades: nextUpgrades,
    stats: {
      ...state.stats,
      upgradesBought: state.stats.upgradesBought + 1,
    },
  };

  if (id === 'coop') {
    const activeCoopCount = getDerivedStats(nextUpgrades).activeCoopCount;
    next.coops = state.coops.map((coop, index) => ({
      ...coop,
      unlocked: index < activeCoopCount,
    }));
  }

  return next;
}

export function canUnlockAutomation(
  state: GameState,
  id: AutomationId,
): boolean {
  if (state.automation[id] || state.coins < AUTOMATION_DEFINITIONS[id].cost) {
    return false;
  }
  return getAutomationRequirementProgress(state.stats, id).met;
}

export function unlockAutomation(
  state: GameState,
  id: AutomationId,
): GameState {
  if (!canUnlockAutomation(state, id)) {
    return state;
  }

  return {
    ...state,
    coins: state.coins - AUTOMATION_DEFINITIONS[id].cost,
    automation: {
      ...state.automation,
      [id]: true,
      collectorTimer:
        id === 'autoCollector' ? 0 : state.automation.collectorTimer,
      runnerTimer: id === 'marketRunner' ? 0 : state.automation.runnerTimer,
    },
  };
}
