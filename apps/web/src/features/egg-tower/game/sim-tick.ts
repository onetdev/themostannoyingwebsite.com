import { resolveWorkerPositionForState } from './collision';
import {
  COOP_PLOT_HALF_DEPTH,
  COOP_PLOT_HALF_WIDTH,
  CORNBREAD_CAPACITY,
  CORNMEAL_CAPACITY,
  DAIRY_PRODUCT_CAPACITY,
  DAY_SECONDS,
  distanceBetween,
  FARM_LAYOUT,
  getCoopEggCapacity,
  getDerivedStats,
  INTERACTION_RADIUS,
  STATION_POINTS,
  TRASH_INTERACTION_RADIUS,
} from './config';
import { getPayrollPerMinute, roundCurrency } from './economy';
import { getKitchenRotten } from './goods';
import { stepRot, stepStockPairRot } from './rot';
import { updateCustomers } from './sim-customers';
import { updateEmployees } from './sim-employees';
import {
  collectMilkAtDairy,
  cutCornAtWorker,
  depositCornAtSilo,
  depositMilkAtBarn,
  updateCoops,
  updateCornfield,
  updateDairy,
  workerNearBarn,
} from './sim-farm';
import { sellStandToCustomer, sellToCustomer } from './sim-sales';
import { updateTruck } from './sim-truck';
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

interface WorkerMove {
  x: number;
  z: number;
  facing: number;
  isMoving: boolean;
}

function stepKeyboardMove(
  worker: GameState['worker'],
  input: GameInput,
  step: number,
): WorkerMove {
  const moveLength = Math.hypot(input.move.x, input.move.z);
  const directionX = input.move.x / moveLength;
  const directionZ = input.move.z / moveLength;
  return {
    x: worker.x + directionX * step,
    z: worker.z + directionZ * step,
    facing: Math.atan2(directionX, directionZ),
    isMoving: step > 0,
  };
}

function stepPathMove(worker: GameState['worker'], step: number): WorkerMove {
  let remaining = step;
  let x = worker.x;
  let z = worker.z;
  let facing = worker.facing;
  let moving = false;
  while (remaining > 0 && worker.path.length > 0) {
    const waypoint = worker.path[0];
    if (!waypoint) {
      break;
    }
    const deltaX = waypoint.x - x;
    const deltaZ = waypoint.z - z;
    const distance = Math.hypot(deltaX, deltaZ);
    if (distance <= remaining || distance < 0.0001) {
      x = waypoint.x;
      z = waypoint.z;
      remaining -= Math.min(distance, remaining);
      worker.path.shift();
      moving = distance > 0.0001 || moving;
    } else {
      facing = Math.atan2(deltaX, deltaZ);
      x += (deltaX / distance) * remaining;
      z += (deltaZ / distance) * remaining;
      remaining = 0;
      moving = true;
    }
  }
  if (worker.path.length === 0) {
    worker.target = null;
    moving = false;
  }
  return { x, z, facing, isMoving: moving };
}

function stepTargetMove(worker: GameState['worker'], step: number): WorkerMove {
  const target = worker.target;
  if (!target) {
    return {
      x: worker.x,
      z: worker.z,
      facing: worker.facing,
      isMoving: false,
    };
  }
  const deltaX = target.x - worker.x;
  const deltaZ = target.z - worker.z;
  const distance = Math.hypot(deltaX, deltaZ);
  if (distance <= step || distance < 0.0001) {
    worker.target = null;
    worker.path = [];
    return { x: target.x, z: target.z, facing: worker.facing, isMoving: false };
  }
  return {
    x: worker.x + (deltaX / distance) * step,
    z: worker.z + (deltaZ / distance) * step,
    facing: Math.atan2(deltaX, deltaZ),
    isMoving: true,
  };
}

function moveWorker(
  state: GameState,
  input: GameInput,
  dt: number,
  moveSpeed: number,
): void {
  const worker = state.worker;
  const step = moveSpeed * dt;
  let planned: WorkerMove;
  if (Math.hypot(input.move.x, input.move.z) > 0.001) {
    worker.target = null;
    worker.path = [];
    planned = stepKeyboardMove(worker, input, step);
  } else if (worker.path.length > 0) {
    planned = stepPathMove(worker, step);
  } else if (worker.target) {
    planned = stepTargetMove(worker, step);
  } else {
    planned = {
      x: worker.x,
      z: worker.z,
      facing: worker.facing,
      isMoving: false,
    };
  }

  const resolved = resolveWorkerPositionForState(state, {
    x: planned.x,
    z: planned.z,
  });
  const moved = resolved.x !== worker.x || resolved.z !== worker.z;
  worker.x = resolved.x;
  worker.z = resolved.z;
  worker.facing = planned.facing;
  worker.isMoving = planned.isMoving && moved;
}

function workerPoint(state: GameState): Vec2 {
  return {
    x: state.worker.x + WORKER_CARRY_OFFSET.x,
    z: state.worker.z + WORKER_CARRY_OFFSET.z,
  };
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
      worker.carriedRotten -
      worker.carriedCorn -
      worker.carriedMilk;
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
  if (!state.buildings.barnBuilt) {
    return;
  }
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

function updateCarryRot(
  state: GameState,
  dt: number,
  rotMultiplier: number,
): void {
  const worker = state.worker;
  const result = stepRot(
    worker.carriedRaw + worker.carriedCooked,
    worker.carriedRotten,
    worker.carriedRotTimer,
    dt * rotMultiplier,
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

function updateCoopRot(
  state: GameState,
  coop: CoopState,
  dt: number,
  rotMultiplier: number,
): void {
  const capacity = getCoopEggCapacity(coop.storageLevel);
  const result = stepRot(
    coop.eggs,
    coop.rotten,
    coop.rotTimer,
    dt * rotMultiplier,
  );
  coop.eggs = result.fresh;
  coop.rotten = result.rotten;
  coop.rotTimer = result.timer;
  state.stats.eggsRotten += result.rotted;
  if (coop.eggs + coop.rotten > capacity) {
    coop.rotten = Math.max(0, capacity - coop.eggs);
  }
}

function updateStockRot(
  state: GameState,
  dt: number,
  rotMultiplier: number,
): void {
  const derived = getDerivedStats(state.upgrades);
  const scaledDt = dt * rotMultiplier;
  const kitchen = stepStockPairRot(
    {
      raw: state.kitchen.raw,
      cooked: state.kitchen.cooked,
      rawRotten: state.kitchen.rawRotten,
      cookedRotten: state.kitchen.cookedRotten,
      rawRotTimer: state.kitchen.rawRotTimer,
      cookedRotTimer: state.kitchen.cookedRotTimer,
    },
    scaledDt,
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
    scaledDt,
  );
  state.market.stand.raw = stand.raw;
  state.market.stand.cooked = stand.cooked;
  state.market.stand.rawRotten = stand.rawRotten;
  state.market.stand.cookedRotten = stand.cookedRotten;
  state.market.stand.rawRotTimer = stand.rawRotTimer;
  state.market.stand.cookedRotTimer = stand.cookedRotTimer;
  state.stats.eggsRotten += stand.rotted;

  // Rot specialty goods too (bakery/dairy).
  const rotKitchenProduct = (
    freshKey: 'cornmeal' | 'cornbread' | 'milk' | 'cheese' | 'butter',
    rottenKey:
      | 'cornmealRotten'
      | 'cornbreadRotten'
      | 'milkRotten'
      | 'cheeseRotten'
      | 'butterRotten',
    timerKey:
      | 'cornmealRotTimer'
      | 'cornbreadRotTimer'
      | 'milkRotTimer'
      | 'cheeseRotTimer'
      | 'butterRotTimer',
  ) => {
    const result = stepRot(
      state.kitchen[freshKey],
      state.kitchen[rottenKey],
      state.kitchen[timerKey],
      scaledDt,
    );
    state.kitchen[freshKey] = result.fresh;
    state.kitchen[rottenKey] = result.rotten;
    state.kitchen[timerKey] = result.timer;
    state.stats.eggsRotten += result.rotted;
  };
  rotKitchenProduct('cornmeal', 'cornmealRotten', 'cornmealRotTimer');
  rotKitchenProduct('cornbread', 'cornbreadRotten', 'cornbreadRotTimer');
  rotKitchenProduct('milk', 'milkRotten', 'milkRotTimer');
  rotKitchenProduct('cheese', 'cheeseRotten', 'cheeseRotTimer');
  rotKitchenProduct('butter', 'butterRotten', 'butterRotTimer');

  const rotStandProduct = (
    freshKey: 'cornbread' | 'cheese' | 'butter',
    rottenKey: 'cornbreadRotten' | 'cheeseRotten' | 'butterRotten',
    timerKey: 'cornbreadRotTimer' | 'cheeseRotTimer' | 'butterRotTimer',
  ) => {
    const result = stepRot(
      state.market.stand[freshKey],
      state.market.stand[rottenKey],
      state.market.stand[timerKey],
      scaledDt,
    );
    state.market.stand[freshKey] = result.fresh;
    state.market.stand[rottenKey] = result.rotted;
    state.market.stand[timerKey] = result.timer;
    state.stats.eggsRotten += result.rotted;
  };
  rotStandProduct('cornbread', 'cornbreadRotten', 'cornbreadRotTimer');
  rotStandProduct('cheese', 'cheeseRotten', 'cheeseRotTimer');
  rotStandProduct('butter', 'butterRotten', 'butterRotTimer');
}

function updateRottenEggs(state: GameState, dt: number): void {
  const derived = getDerivedStats(state.upgrades);
  for (const coop of state.coops) {
    if (!coop.unlocked) {
      continue;
    }
    updateCoopRot(state, coop, dt, derived.rotMultiplier);
  }
  updateStockRot(state, dt, derived.rotMultiplier);
  updateCarryRot(state, dt, derived.rotMultiplier);
}

interface RottableStock {
  rawRotten: number;
  cookedRotten: number;
  rawRotTimer: number;
  cookedRotTimer: number;
  cornmealRotten?: number;
  cornbreadRotten?: number;
  cheeseRotten?: number;
  butterRotten?: number;
  milkRotten?: number;
  cornmealRotTimer?: number;
  cornbreadRotTimer?: number;
  cheeseRotTimer?: number;
  butterRotTimer?: number;
  milkRotTimer?: number;
}

const ROTTEN_PRODUCT_KEYS = [
  'cornmealRotten',
  'cornbreadRotten',
  'cheeseRotten',
  'butterRotten',
  'milkRotten',
] as const;

const ROT_TIMER_PRODUCT_KEYS = [
  'cornmealRotTimer',
  'cornbreadRotTimer',
  'cheeseRotTimer',
  'butterRotTimer',
  'milkRotTimer',
] as const;

function clearOptionalStockKeys(
  stock: RottableStock,
  keys: readonly (keyof RottableStock)[],
): void {
  for (const key of keys) {
    if (stock[key] !== undefined) {
      stock[key] = 0;
    }
  }
}

function discardStockRotten(state: GameState, stock: RottableStock): number {
  const extra = ROTTEN_PRODUCT_KEYS.reduce(
    (total, key) => total + Math.floor(stock[key] ?? 0),
    0,
  );
  const trashed = Math.floor(stock.rawRotten + stock.cookedRotten) + extra;
  if (trashed <= 0) {
    return 0;
  }
  stock.rawRotten = 0;
  stock.cookedRotten = 0;
  stock.rawRotTimer = 0;
  stock.cookedRotTimer = 0;
  clearOptionalStockKeys(stock, ROTTEN_PRODUCT_KEYS);
  clearOptionalStockKeys(stock, ROT_TIMER_PRODUCT_KEYS);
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

const KITCHEN_FOOTPRINT = { halfWidth: 2, halfDepth: 1.5 };
const STAND_FOOTPRINT = { halfWidth: 1.5, halfDepth: 1 };

function visitTrashBin(state: GameState, events: SimulationEvent[]): boolean {
  const position: Vec2 = { x: state.worker.x, z: state.worker.z };
  // Measure to the bin's footprint so the large interaction radius feels right.
  const nearTrash =
    distanceToRect(position, {
      ...FARM_LAYOUT.trash,
      halfWidth: 0.5,
      halfDepth: 0.5,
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
    state.buildings.barnBuilt &&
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
  dt: number,
  events: SimulationEvent[],
): {
  nearKitchen: boolean;
} {
  const derived = getDerivedStats(state.upgrades);
  const workerPosition: Vec2 = { x: state.worker.x, z: state.worker.z };
  const nearKitchen = workerNearBarn(state);
  const nearMarket =
    distanceBetween(workerPosition, FARM_LAYOUT.market) <=
    INTERACTION_RADIUS.market;

  collectFromNearbyCoops(
    state,
    derived.capacity,
    (coop) => distanceToCoopFootprint(workerPosition, coop) <= 1.1,
    events,
  );

  cutCornAtWorker(state, events, dt);
  depositCornAtSilo(state, events);
  collectMilkAtDairy(state, events);
  depositMilkAtBarn(state, events);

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

function kitchenRecipeRuns(
  state: GameState,
  canWork: boolean,
  dt: number,
): { cooking: boolean } {
  if (!canWork || !state.buildings.barnBuilt) {
    return { cooking: false };
  }
  const derived = getDerivedStats(state.upgrades);
  const kitchen = state.kitchen;
  let anyCooking = false;

  // Classic cooked-egg recipe.
  const hasEggRoom =
    kitchen.cooked + kitchen.cookedRotten < derived.kitchenCookedCapacity;
  if (kitchen.raw > 0 && hasEggRoom) {
    anyCooking = true;
    kitchen.cookTimer += dt;
    let batches = 0;
    while (
      kitchen.cookTimer >= derived.cookDuration &&
      kitchen.raw > 0 &&
      kitchen.cooked + kitchen.cookedRotten < derived.kitchenCookedCapacity &&
      batches < 8
    ) {
      kitchen.cookTimer -= derived.cookDuration;
      const cooked = Math.min(
        derived.cookBatch,
        kitchen.raw,
        derived.kitchenCookedCapacity - kitchen.cooked - kitchen.cookedRotten,
      );
      if (cooked <= 0) {
        break;
      }
      kitchen.raw -= cooked;
      kitchen.cooked += cooked;
      state.stats.eggsCooked += cooked;
      batches += 1;
    }
  } else {
    kitchen.cookTimer = 0;
  }

  // Bakery: mill corn into cornmeal, bake cornmeal + rawEgg into cornbread.
  if (state.buildings.bakery) {
    const cornmealRoom =
      CORNMEAL_CAPACITY -
      (kitchen.cornmeal + getKitchenRotten(kitchen, 'cornmeal'));
    if (cornmealRoom > 0 && state.buildings.silo.corn >= 1) {
      anyCooking = true;
      kitchen.millTimer += dt;
      while (
        kitchen.millTimer >= derived.millDuration &&
        state.buildings.silo.corn >= 1 &&
        kitchen.cornmeal + kitchen.cornmealRotten < CORNMEAL_CAPACITY
      ) {
        kitchen.millTimer -= derived.millDuration;
        state.buildings.silo.corn -= 1;
        kitchen.cornmeal += 1;
      }
    }
    const breadRoom =
      CORNBREAD_CAPACITY - (kitchen.cornbread + kitchen.cornbreadRotten);
    if (kitchen.cornmeal >= 1 && kitchen.raw >= 1 && breadRoom > 0) {
      anyCooking = true;
      kitchen.bakeTimer += dt;
      while (
        kitchen.bakeTimer >= derived.bakeDuration &&
        kitchen.cornmeal >= 1 &&
        kitchen.raw >= 1 &&
        kitchen.cornbread + kitchen.cornbreadRotten < CORNBREAD_CAPACITY
      ) {
        kitchen.bakeTimer -= derived.bakeDuration;
        const breadCount = 1 + derived.bakeryBatch;
        const breadMake = Math.min(
          breadCount,
          kitchen.cornmeal,
          kitchen.raw,
          CORNBREAD_CAPACITY - (kitchen.cornbread + kitchen.cornbreadRotten),
        );
        if (breadMake <= 0) {
          break;
        }
        kitchen.cornmeal -= breadMake;
        kitchen.raw -= breadMake;
        kitchen.cornbread += breadMake;
        state.stats.cornbreadBaked += breadMake;
      }
    } else if (kitchen.cornmeal < 1 || kitchen.raw < 1) {
      kitchen.bakeTimer = Math.max(0, kitchen.bakeTimer - dt * 0);
    }
  } else {
    kitchen.cornmeal = 0;
    kitchen.cornmealRotten = 0;
    kitchen.cornbread = 0;
    kitchen.cornbreadRotten = 0;
  }

  // Dairy: churn milk into cheese and butter.
  if (state.buildings.dairy.built) {
    const hasMilkRoom =
      kitchen.milk + kitchen.milkRotten < DAIRY_PRODUCT_CAPACITY;
    const cheeseRoom =
      kitchen.cheese + kitchen.cheeseRotten < DAIRY_PRODUCT_CAPACITY;
    const butterRoom =
      kitchen.butter + kitchen.butterRotten < DAIRY_PRODUCT_CAPACITY;
    if (
      (kitchen.milk >= 1 && butterRoom) ||
      (kitchen.milk >= 2 && cheeseRoom)
    ) {
      anyCooking = true;
      kitchen.churnTimer += dt;
      let runs = 0;
      while (kitchen.churnTimer >= derived.churnDuration && runs < 8) {
        const cheeseMake = Math.min(
          1 + derived.dairyBatch,
          Math.floor(kitchen.milk / 2),
          DAIRY_PRODUCT_CAPACITY - (kitchen.cheese + kitchen.cheeseRotten),
        );
        if (cheeseMake > 0) {
          kitchen.churnTimer -= derived.churnDuration;
          kitchen.milk -= cheeseMake * 2;
          kitchen.cheese += cheeseMake;
          state.stats.cheeseMade += cheeseMake;
        } else {
          const butterMake = Math.min(
            1 + derived.dairyBatch,
            kitchen.milk,
            DAIRY_PRODUCT_CAPACITY - (kitchen.butter + kitchen.butterRotten),
          );
          if (butterMake <= 0) {
            break;
          }
          kitchen.churnTimer -= derived.churnDuration;
          kitchen.milk -= butterMake;
          kitchen.butter += butterMake;
          state.stats.butterMade += butterMake;
        }
        runs += 1;
      }
    } else {
      kitchen.churnTimer = 0;
    }
    void hasMilkRoom;
  }

  return { cooking: anyCooking };
}

function updateKitchen(
  state: GameState,
  dt: number,
  nearKitchen: boolean,
): void {
  const cookEmployee = state.employees.autoCook;
  const cookAtWindow =
    state.buildings.barnBuilt &&
    state.automation.autoCook &&
    !state.accounting.payrollUnpaid &&
    cookEmployee !== undefined &&
    Math.hypot(
      cookEmployee.x - STATION_POINTS.kitchen.x,
      cookEmployee.z - STATION_POINTS.kitchen.z,
    ) <= 0.45;
  const canCook = nearKitchen || cookAtWindow;
  kitchenRecipeRuns(state, canCook, dt);
}

function applyOperatingCosts(state: GameState, dt: number): void {
  state.accounting.timer += dt;
  if (state.accounting.timer < DAY_SECONDS) {
    return;
  }
  state.accounting.timer -= DAY_SECONDS;

  // Wages are the only daily cash cost; hens eat corn from the silo instead.
  const payroll = roundCurrency(getPayrollPerMinute(state));
  const payrollUnpaid = state.coins < payroll;
  state.coins = roundCurrency(state.coins - payroll);
  if (state.coins < 0) {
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
    farmhand: clone(employees.farmhand),
    harvester: clone(employees.harvester),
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
    kitchen: {
      ...state.kitchen,
    },
    buildings: {
      ...state.buildings,
      silo: { ...state.buildings.silo },
      dairy: { ...state.buildings.dairy },
      cornfield: state.buildings.cornfield.map((clump) => ({ ...clump })),
    },
    market: {
      ...state.market,
      customers: state.market.customers.map((customer) => ({
        ...customer,
        order: customer.order.map((line) => ({ ...line })),
      })),
      stand: { ...state.market.stand },
    },
    worker: {
      ...state.worker,
      target: state.worker.target ? { ...state.worker.target } : null,
      path: state.worker.path.map((point) => ({ ...point })),
    },
    truck: { ...state.truck },
    stats: { ...state.stats },
  };

  if (next.gameOver) {
    return next;
  }

  moveWorker(next, input, dt, derived.moveSpeed);
  updateCustomers(next, dt, derived);
  updateCoops(next, dt);
  updateCornfield(next, dt);
  updateDairy(next, dt);
  updateWeasels(next, dt, events);
  updateTruck(next, dt, events);
  updateRottenEggs(next, dt);
  updateEmployees(next, dt, events);
  const { nearKitchen } = updateWorkerInteractions(next, dt, events);
  updatePurchaseBanks(next, dt, events);
  updateKitchen(next, dt, nearKitchen);
  applyOperatingCosts(next, dt);
  next.explosions = next.explosions.filter(
    (explosion) => next.elapsed - explosion.startedAt < 1,
  );

  return next;
}
