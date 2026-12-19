import { resolveWorkerPositionForState } from './collision';
import {
  COOP_PLOT_HALF_DEPTH,
  COOP_PLOT_HALF_WIDTH,
  DAY_SECONDS,
  distanceBetween,
  FARM_LAYOUT,
  getCoopEggCapacity,
  getCoopLayInterval,
  getDerivedStats,
  INTERACTION_RADIUS,
  STATION_POINTS,
  TRASH_INTERACTION_RADIUS,
} from './config';
import {
  getFeedCostPerMinute,
  getPayrollPerMinute,
  roundCurrency,
} from './economy';
import { stepRot, stepStockPairRot } from './rot';
import { updateCustomers } from './sim-customers';
import { updateEmployees } from './sim-employees';
import { sellStandToCustomer, sellToCustomer } from './sim-sales';
import { updatePurchaseBanks } from './stations';
import type {
  CoopState,
  EmployeeState,
  GameInput,
  GameState,
  SimulationEvent,
  Vec2,
} from './types';
import { updateWeasels } from './weasels';

const WORKER_CARRY_OFFSET: Vec2 = { x: 0, z: 0.35 };
const KITCHEN_STACK_OFFSET: Vec2 = { x: 2.15, z: 0.25 };
const KITCHEN_COOKED_OFFSET: Vec2 = { x: 2.15, z: -0.35 };

function moveWorker(
  state: GameState,
  input: GameInput,
  dt: number,
  moveSpeed: number,
): void {
  const worker = state.worker;
  const moveLength = Math.hypot(input.move.x, input.move.z);
  let attempted: Vec2 = { x: worker.x, z: worker.z };
  let isMoving = false;

  if (moveLength > 0.001) {
    const directionX = input.move.x / moveLength;
    const directionZ = input.move.z / moveLength;
    const step = moveSpeed * dt;
    worker.target = null;
    attempted = {
      x: worker.x + directionX * step,
      z: worker.z + directionZ * step,
    };
    worker.facing = Math.atan2(directionX, directionZ);
    isMoving = step > 0;
  } else if (worker.target) {
    const target = worker.target;
    const deltaX = target.x - worker.x;
    const deltaZ = target.z - worker.z;
    const distance = Math.hypot(deltaX, deltaZ);
    const step = moveSpeed * dt;

    if (distance <= step || distance < 0.0001) {
      attempted = { x: target.x, z: target.z };
      worker.target = null;
      worker.isMoving = false;
    } else {
      attempted = {
        x: worker.x + (deltaX / distance) * step,
        z: worker.z + (deltaZ / distance) * step,
      };
      worker.facing = Math.atan2(deltaX, deltaZ);
      isMoving = true;
    }
  } else {
    worker.isMoving = false;
  }

  const resolved = resolveWorkerPositionForState(state, attempted);
  const moved = resolved.x !== worker.x || resolved.z !== worker.z;
  worker.x = resolved.x;
  worker.z = resolved.z;
  worker.isMoving = isMoving && moved;
}

function workerPoint(state: GameState): Vec2 {
  return {
    x: state.worker.x + WORKER_CARRY_OFFSET.x,
    z: state.worker.z + WORKER_CARRY_OFFSET.z,
  };
}

function updateCoops(state: GameState, dt: number): void {
  const feedStopped = state.accounting.feedUnpaid;
  for (const coop of state.coops) {
    if (!coop.unlocked || coop.hens <= 0) {
      continue;
    }
    if (feedStopped) {
      coop.layTimer = Math.min(coop.layTimer, 0.5);
      continue;
    }
    const layInterval = getCoopLayInterval();
    const eggCapacity = getCoopEggCapacity(coop.storageLevel);
    coop.layTimer += dt * coop.hens;
    let laid = 0;
    while (
      coop.layTimer >= layInterval &&
      coop.eggs + coop.rotten < eggCapacity &&
      laid < 8
    ) {
      coop.layTimer -= layInterval;
      coop.eggs += 1;
      state.stats.eggsLaid += 1;
      laid += 1;
    }
    if (coop.eggs + coop.rotten >= eggCapacity) {
      coop.layTimer = Math.min(coop.layTimer, layInterval);
    }
  }
}

function distanceToCoopFootprint(
  point: Vec2,
  coop: { x: number; z: number },
): number {
  const clampedX = Math.min(
    Math.max(point.x, coop.x - COOP_PLOT_HALF_WIDTH),
    coop.x + COOP_PLOT_HALF_WIDTH,
  );
  const clampedZ = Math.min(
    Math.max(point.z, coop.z - COOP_PLOT_HALF_DEPTH),
    coop.z + COOP_PLOT_HALF_DEPTH,
  );
  return Math.hypot(point.x - clampedX, point.z - clampedZ);
}

function collectFromNearbyCoops(
  state: GameState,
  capacity: number,
  nearCoop: (coop: { x: number; z: number }) => boolean,
  events: SimulationEvent[],
): void {
  const worker = state.worker;

  for (const coop of state.coops) {
    if (!coop.unlocked || coop.eggs <= 0 || !nearCoop(coop)) {
      continue;
    }

    const space =
      capacity -
      worker.carriedRaw -
      worker.carriedCooked -
      worker.carriedRotten;
    if (space <= 0) {
      break;
    }

    const take = Math.min(space, coop.eggs);
    if (take > 0) {
      coop.eggs -= take;
      worker.carriedRaw += take;
      state.stats.eggsCollected += take;
      events.push({
        type: 'egg-transfer',
        from: { x: coop.x, z: coop.z + 1.25 },
        to: workerPoint(state),
        toTarget: 'worker',
        count: take,
        cooked: false,
      });
    }
  }
}

function visitKitchen(
  state: GameState,
  capacity: number,
  events: SimulationEvent[],
): void {
  const worker = state.worker;
  const derived = getDerivedStats(state.upgrades);

  const rawSpace = Math.max(
    0,
    derived.kitchenRawCapacity - state.kitchen.raw - state.kitchen.rawRotten,
  );
  const deposit = Math.min(worker.carriedRaw, rawSpace);
  if (deposit > 0) {
    worker.carriedRaw -= deposit;
    state.kitchen.raw += deposit;
    events.push({
      type: 'egg-transfer',
      from: workerPoint(state),
      to: {
        x: FARM_LAYOUT.kitchen.x + KITCHEN_STACK_OFFSET.x,
        z: FARM_LAYOUT.kitchen.z + KITCHEN_STACK_OFFSET.z,
      },
      toTarget: 'kitchen',
      count: deposit,
      cooked: false,
    });
  }

  const carrySpace =
    capacity - worker.carriedRaw - worker.carriedCooked - worker.carriedRotten;
  const pickup = Math.min(Math.max(0, carrySpace), state.kitchen.cooked);
  if (pickup > 0) {
    state.kitchen.cooked -= pickup;
    worker.carriedCooked += pickup;
    events.push({
      type: 'egg-transfer',
      from: {
        x: FARM_LAYOUT.kitchen.x + KITCHEN_COOKED_OFFSET.x,
        z: FARM_LAYOUT.kitchen.z + KITCHEN_COOKED_OFFSET.z,
      },
      to: workerPoint(state),
      toTarget: 'worker',
      count: pickup,
      cooked: true,
    });
  }
}

function updateCarryRot(state: GameState, dt: number): void {
  const worker = state.worker;
  const result = stepRot(
    worker.carriedRaw + worker.carriedCooked,
    worker.carriedRotten,
    worker.carriedRotTimer,
    dt,
  );
  if (result.rotted <= 0) {
    worker.carriedRotTimer = result.timer;
    return;
  }
  let spoil = result.rotted;
  const rawSpoil = Math.min(worker.carriedRaw, spoil);
  worker.carriedRaw -= rawSpoil;
  spoil -= rawSpoil;
  if (spoil > 0) {
    worker.carriedCooked = Math.max(0, worker.carriedCooked - spoil);
  }
  worker.carriedRotten += result.rotted;
  worker.carriedRotTimer = result.timer;
  state.stats.eggsRotten += result.rotted;
}

function updateCoopRot(state: GameState, coop: CoopState, dt: number): void {
  const capacity = getCoopEggCapacity(coop.storageLevel);
  const result = stepRot(coop.eggs, coop.rotten, coop.rotTimer, dt);
  coop.eggs = result.fresh;
  coop.rotten = result.rotten;
  coop.rotTimer = result.timer;
  state.stats.eggsRotten += result.rotted;
  if (coop.eggs + coop.rotten > capacity) {
    coop.rotten = Math.max(0, capacity - coop.eggs);
  }
}

function updateStockRot(state: GameState, dt: number): void {
  const derived = getDerivedStats(state.upgrades);
  const kitchen = stepStockPairRot(
    {
      raw: state.kitchen.raw,
      cooked: state.kitchen.cooked,
      rawRotten: state.kitchen.rawRotten,
      cookedRotten: state.kitchen.cookedRotten,
      rawRotTimer: state.kitchen.rawRotTimer,
      cookedRotTimer: state.kitchen.cookedRotTimer,
    },
    dt,
  );
  state.kitchen.raw = kitchen.raw;
  state.kitchen.cooked = kitchen.cooked;
  state.kitchen.rawRotten = kitchen.rawRotten;
  state.kitchen.cookedRotten = kitchen.cookedRotten;
  state.kitchen.rawRotTimer = kitchen.rawRotTimer;
  state.kitchen.cookedRotTimer = kitchen.cookedRotTimer;
  state.stats.eggsRotten += kitchen.rotted;
  // Keep storage capacity honest if a hand-edited save overfilled it.
  if (
    state.kitchen.raw + state.kitchen.rawRotten >
    derived.kitchenRawCapacity
  ) {
    state.kitchen.rawRotten = Math.max(
      0,
      derived.kitchenRawCapacity - state.kitchen.raw,
    );
  }
  if (
    state.kitchen.cooked + state.kitchen.cookedRotten >
    derived.kitchenCookedCapacity
  ) {
    state.kitchen.cookedRotten = Math.max(
      0,
      derived.kitchenCookedCapacity - state.kitchen.cooked,
    );
  }

  const stand = stepStockPairRot(
    {
      raw: state.market.stand.raw,
      cooked: state.market.stand.cooked,
      rawRotten: state.market.stand.rawRotten,
      cookedRotten: state.market.stand.cookedRotten,
      rawRotTimer: state.market.stand.rawRotTimer,
      cookedRotTimer: state.market.stand.cookedRotTimer,
    },
    dt,
  );
  state.market.stand.raw = stand.raw;
  state.market.stand.cooked = stand.cooked;
  state.market.stand.rawRotten = stand.rawRotten;
  state.market.stand.cookedRotten = stand.cookedRotten;
  state.market.stand.rawRotTimer = stand.rawRotTimer;
  state.market.stand.cookedRotTimer = stand.cookedRotTimer;
  state.stats.eggsRotten += stand.rotted;
}

function updateRottenEggs(state: GameState, dt: number): void {
  for (const coop of state.coops) {
    if (!coop.unlocked) {
      continue;
    }
    updateCoopRot(state, coop, dt);
  }
  updateStockRot(state, dt);
  updateCarryRot(state, dt);
}

function discardStockRotten(
  state: GameState,
  stock: {
    rawRotten: number;
    cookedRotten: number;
    rawRotTimer: number;
    cookedRotTimer: number;
  },
): number {
  const trashed = Math.floor(stock.rawRotten + stock.cookedRotten);
  if (trashed <= 0) {
    return 0;
  }
  stock.rawRotten = 0;
  stock.cookedRotten = 0;
  stock.rawRotTimer = 0;
  stock.cookedRotTimer = 0;
  state.stats.eggsTrashed += trashed;
  return trashed;
}

function distanceToRect(
  point: Vec2,
  rect: { x: number; z: number; halfWidth: number; halfDepth: number },
): number {
  const clampedX = Math.min(
    Math.max(point.x, rect.x - rect.halfWidth),
    rect.x + rect.halfWidth,
  );
  const clampedZ = Math.min(
    Math.max(point.z, rect.z - rect.halfDepth),
    rect.z + rect.halfDepth,
  );
  return Math.hypot(point.x - clampedX, point.z - clampedZ);
}

const KITCHEN_FOOTPRINT = { halfWidth: 1.95, halfDepth: 1.5 };
const STAND_FOOTPRINT = { halfWidth: 1.7, halfDepth: 0.9 };

function visitTrashBin(state: GameState, events: SimulationEvent[]): boolean {
  const position: Vec2 = { x: state.worker.x, z: state.worker.z };
  // Measure to the bin's footprint so the large interaction radius feels right.
  const nearTrash =
    distanceToRect(position, {
      ...FARM_LAYOUT.trash,
      halfWidth: 0.5,
      halfDepth: 0.4,
    }) <= 1.25;
  if (!nearTrash) {
    return false;
  }
  const trashedCarry = Math.floor(state.worker.carriedRotten);
  if (trashedCarry > 0) {
    state.worker.carriedRotten -= trashedCarry;
    state.worker.carriedRotTimer = 0;
    state.stats.eggsTrashed += trashedCarry;
    events.push({
      type: 'egg-transfer',
      from: workerPoint(state),
      to: FARM_LAYOUT.trash,
      toTarget: 'trash',
      count: trashedCarry,
      cooked: false,
    });
  }
  for (const coop of state.coops) {
    if (!coop.unlocked) {
      continue;
    }
    if (distanceToCoopFootprint(position, coop) > TRASH_INTERACTION_RADIUS) {
      continue;
    }
    const trashed = Math.floor(coop.rotten);
    if (trashed > 0) {
      coop.rotten -= trashed;
      coop.rotTimer = 0;
      state.stats.eggsTrashed += trashed;
      events.push({
        type: 'egg-transfer',
        from: { x: coop.x, z: coop.z + 1.25 },
        to: FARM_LAYOUT.trash,
        toTarget: 'trash',
        count: trashed,
        cooked: false,
      });
    }
  }
  if (
    distanceToRect(position, {
      ...FARM_LAYOUT.kitchen,
      ...KITCHEN_FOOTPRINT,
    }) <= TRASH_INTERACTION_RADIUS
  ) {
    const trashed = discardStockRotten(state, state.kitchen);
    if (trashed > 0) {
      events.push({
        type: 'egg-transfer',
        from: FARM_LAYOUT.kitchen,
        to: FARM_LAYOUT.trash,
        toTarget: 'trash',
        count: trashed,
        cooked: false,
      });
    }
  }
  if (
    distanceToRect(position, {
      ...FARM_LAYOUT.market,
      ...STAND_FOOTPRINT,
    }) <= TRASH_INTERACTION_RADIUS
  ) {
    const trashed = discardStockRotten(state, state.market.stand);
    if (trashed > 0) {
      events.push({
        type: 'egg-transfer',
        from: FARM_LAYOUT.market,
        to: FARM_LAYOUT.trash,
        toTarget: 'trash',
        count: trashed,
        cooked: false,
      });
    }
  }
  return true;
}

function updateWorkerInteractions(
  state: GameState,
  events: SimulationEvent[],
): {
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
    (coop) => distanceToCoopFootprint(workerPosition, coop) <= 1.1,
    events,
  );

  if (nearKitchen) {
    visitKitchen(state, derived.capacity, events);
  }

  visitTrashBin(state, events);

  if (nearMarket) {
    sellToCustomer({
      state,
      user: 'worker',
      maxToSell: derived.capacity,
      events,
    });
  }

  // The stand only serves when someone is actually behind the counter: the
  // worker near the stall or a paid carrier physically standing at the stand.
  const runner = state.employees.marketRunner;
  const runnerAtStand =
    state.automation.marketRunner &&
    !state.accounting.payrollUnpaid &&
    runner !== undefined &&
    distanceBetween(runner, STATION_POINTS.stand) <= 1.4;
  const standStaffed = nearMarket || runnerAtStand;
  if (standStaffed) {
    sellStandToCustomer(state, events);
  }

  return { nearKitchen };
}

function updateKitchen(
  state: GameState,
  dt: number,
  nearKitchen: boolean,
): void {
  const derived = getDerivedStats(state.upgrades);
  const cookEmployee = state.employees.autoCook;
  const cookAtWindow =
    state.automation.autoCook &&
    !state.accounting.payrollUnpaid &&
    cookEmployee !== undefined &&
    Math.hypot(
      cookEmployee.x - STATION_POINTS.kitchen.x,
      cookEmployee.z - STATION_POINTS.kitchen.z,
    ) <= 0.45;
  const canCook = nearKitchen || cookAtWindow;
  const hasRoom =
    state.kitchen.raw > 0 &&
    state.kitchen.cooked + state.kitchen.cookedRotten <
      derived.kitchenCookedCapacity;

  if (!canCook || !hasRoom) {
    if (!hasRoom) {
      state.kitchen.cookTimer = 0;
    }
    return;
  }

  state.kitchen.cookTimer += dt;
  let batches = 0;

  while (
    state.kitchen.cookTimer >= derived.cookDuration &&
    state.kitchen.raw > 0 &&
    state.kitchen.cooked + state.kitchen.cookedRotten <
      derived.kitchenCookedCapacity &&
    batches < 8
  ) {
    state.kitchen.cookTimer -= derived.cookDuration;
    const cooked = Math.min(
      derived.cookBatch,
      state.kitchen.raw,
      derived.kitchenCookedCapacity -
        state.kitchen.cooked -
        state.kitchen.cookedRotten,
    );
    if (cooked <= 0) {
      break;
    }
    state.kitchen.raw -= cooked;
    state.kitchen.cooked += cooked;
    state.stats.eggsCooked += cooked;
    batches += 1;
  }
}

function applyOperatingCosts(state: GameState, dt: number): void {
  state.accounting.timer += dt;
  if (state.accounting.timer < DAY_SECONDS) {
    return;
  }
  state.accounting.timer -= DAY_SECONDS;

  const feed = roundCurrency(getFeedCostPerMinute(state));
  const payroll = roundCurrency(getPayrollPerMinute(state));

  // Daily costs are always charged; the wallet is allowed to go negative.
  const totalDue = roundCurrency(feed + payroll);
  const feedUnpaid = state.coins < feed;
  const payrollUnpaid = state.coins < payroll;
  state.coins = roundCurrency(state.coins - totalDue);
  if (state.coins < 0) {
    state.accounting.feedUnpaid = feedUnpaid;
    state.accounting.payrollUnpaid = payrollUnpaid;
    state.accounting.negativeStreak = Math.min(
      3,
      state.accounting.negativeStreak + 1,
    );
    if (state.accounting.negativeStreak >= 3 && !state.cheats.godMode) {
      state.gameOver = true;
    }
  } else {
    state.accounting.negativeStreak = 0;
    state.accounting.feedUnpaid = false;
    state.accounting.payrollUnpaid = false;
  }
}

function coopsForState(coops: CoopState[]): CoopState[] {
  return coops.map((coop) => ({ ...coop }));
}

function employeesForState(
  employees: GameState['employees'],
): GameState['employees'] {
  const clone = (employee: EmployeeState): EmployeeState => ({
    ...employee,
    path: employee.path.map((point) => ({ ...point })),
  });
  return {
    autoCollector: clone(employees.autoCollector),
    autoCook: clone(employees.autoCook),
    marketRunner: clone(employees.marketRunner),
    autoTrash: clone(employees.autoTrash),
  };
}

export function advanceSimulation(
  state: GameState,
  input: GameInput,
  dt: number,
  events: SimulationEvent[] = [],
): GameState {
  const derived = getDerivedStats(state.upgrades);
  const next: GameState = {
    ...state,
    elapsed: state.gameOver ? state.elapsed : state.elapsed + dt,
    automation: { ...state.automation },
    employees: employeesForState(state.employees),
    purchaseBanks: { ...state.purchaseBanks },
    loans: state.loans.map((loan) => ({ ...loan })),
    explosions: state.explosions.map((explosion) => ({ ...explosion })),
    accounting: { ...state.accounting },
    coops: coopsForState(state.coops),
    weasels: state.weasels.map((weasel) => ({ ...weasel })),
    kitchen: { ...state.kitchen },
    market: {
      ...state.market,
      customers: state.market.customers.map((customer) => ({ ...customer })),
      stand: { ...state.market.stand },
    },
    worker: {
      ...state.worker,
      target: state.worker.target ? { ...state.worker.target } : null,
    },
    stats: { ...state.stats },
  };

  if (next.gameOver) {
    return next;
  }

  moveWorker(next, input, dt, derived.moveSpeed);
  updateCustomers(next, dt, derived);
  updateCoops(next, dt);
  updateWeasels(next, dt, events);
  updateRottenEggs(next, dt);
  updateEmployees(next, dt, events);
  const { nearKitchen } = updateWorkerInteractions(next, events);
  updatePurchaseBanks(next, dt);
  updateKitchen(next, dt, nearKitchen);
  applyOperatingCosts(next, dt);
  next.explosions = next.explosions.filter(
    (explosion) => next.elapsed - explosion.startedAt < 1,
  );

  return next;
}
