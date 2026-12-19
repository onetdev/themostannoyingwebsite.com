import { resolveWorkerPositionForState } from './collision';
import {
  DAY_SECONDS,
  distanceBetween,
  FARM_LAYOUT,
  getCoopEggCapacity,
  getCoopLayInterval,
  getDerivedStats,
  INTERACTION_RADIUS,
  STATION_POINTS,
} from './config';
import {
  getFeedCostPerMinute,
  getPayrollPerMinute,
  roundCurrency,
} from './economy';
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
      coop.eggs < eggCapacity &&
      laid < 8
    ) {
      coop.layTimer -= layInterval;
      coop.eggs += 1;
      state.stats.eggsLaid += 1;
      laid += 1;
    }
    if (coop.eggs >= eggCapacity) {
      coop.layTimer = Math.min(coop.layTimer, layInterval);
    }
  }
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

    const space = capacity - worker.carriedRaw - worker.carriedCooked;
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

  const rawSpace = Math.max(0, derived.kitchenRawCapacity - state.kitchen.raw);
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

  const carrySpace = capacity - worker.carriedRaw - worker.carriedCooked;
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
    (coop) => distanceBetween(workerPosition, coop) <= INTERACTION_RADIUS.coop,
    events,
  );

  if (nearKitchen) {
    visitKitchen(state, derived.capacity, events);
  }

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
    state.kitchen.cooked < derived.kitchenCookedCapacity;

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
    state.kitchen.cooked < derived.kitchenCookedCapacity &&
    batches < 8
  ) {
    state.kitchen.cookTimer -= derived.cookDuration;
    const cooked = Math.min(
      derived.cookBatch,
      state.kitchen.raw,
      derived.kitchenCookedCapacity - state.kitchen.cooked,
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
    loan: { ...state.loan },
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
  updateEmployees(next, dt, events);
  const { nearKitchen } = updateWorkerInteractions(next, events);
  updatePurchaseBanks(next, dt);
  updateKitchen(next, dt, nearKitchen);
  applyOperatingCosts(next, dt);

  return next;
}
