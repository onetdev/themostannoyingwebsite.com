import {
  COOP_PLOT_HALF_DEPTH,
  COOP_PLOT_HALF_WIDTH,
  distanceBetween,
  FARM_LAYOUT,
  getDerivedStats,
  INTERACTION_RADIUS,
  STATION_POINTS,
  TRASH_INTERACTION_RADIUS,
} from '../config';
import type { GameInput, GameState, SimulationEvent, Vec2 } from '../types';
import { resolveWorkerPositionForState } from './collision';
import {
  collectMilkAtDairy,
  cutWheatAtWorker,
  depositMilkAtBarn,
  depositWheatAtSilo,
  workerCarrySpace,
  workerNearBarn,
} from './sim-farm';
import { discardStockRotten } from './sim-rot';
import { sellStandToCustomer, sellToCustomer } from './sim-sales';

const WORKER_CARRY_OFFSET: Vec2 = { x: 0, z: 0.35 };
const KITCHEN_STACK_OFFSET: Vec2 = { x: 2.15, z: 0.25 };
const KITCHEN_COOKED_OFFSET: Vec2 = { x: 2.15, z: -0.35 };
/**
 * Each tile walked into the wheat field halves the worker's movement speed
 * (1 → 0.5 → 0.25 → 0.125). At or below 20% of the base speed the worker runs
 * out of the field and is pushed back onto the southern edge.
 */
const WHEAT_FIELD_SPEED_HALF = 0.5;
const WHEAT_FIELD_EJECT_SPEED_RATIO = 0.2;
const WHEAT_FIELD_EPSILON = 1e-9;
const WHEAT_FIELD_RECT = {
  minX: FARM_LAYOUT.wheatField.rect.tx,
  maxX: FARM_LAYOUT.wheatField.rect.tx + FARM_LAYOUT.wheatField.rect.tw,
  minZ: FARM_LAYOUT.wheatField.rect.tz,
  maxZ: FARM_LAYOUT.wheatField.rect.tz + FARM_LAYOUT.wheatField.rect.td,
};

/**
 * Tiles walked inside the wheat field at a point, counted in from the field's
 * only open edge (the south side beside the dirt track). 0 means outside.
 */
function wheatFieldDepth(point: Vec2): number {
  const inside =
    point.x > WHEAT_FIELD_RECT.minX &&
    point.x < WHEAT_FIELD_RECT.maxX &&
    point.z > WHEAT_FIELD_RECT.minZ &&
    point.z < WHEAT_FIELD_RECT.maxZ;
  if (!inside) {
    return 0;
  }
  return Math.floor(WHEAT_FIELD_RECT.maxZ - point.z - WHEAT_FIELD_EPSILON) + 1;
}

function wheatFieldSpeedRatio(depth: number): number {
  if (depth <= 0) {
    return 1;
  }
  return WHEAT_FIELD_SPEED_HALF ** depth;
}

/** Pushes the worker back onto the field's south edge after running out. */
function ejectFromWheatField(state: GameState, planned: WorkerMove): void {
  const worker = state.worker;
  const resolved = resolveWorkerPositionForState(state, {
    x: planned.x,
    z: WHEAT_FIELD_RECT.maxZ,
  });
  worker.x = resolved.x;
  worker.z = resolved.z;
  worker.facing = planned.facing;
  worker.isMoving = false;
  worker.target = null;
  worker.path = [];
}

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
  const currentDepth = wheatFieldDepth({ x: worker.x, z: worker.z });
  const speedRatio = wheatFieldSpeedRatio(currentDepth);
  const step = moveSpeed * Math.min(1, speedRatio) * dt;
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

  if (
    planned.isMoving &&
    wheatFieldSpeedRatio(wheatFieldDepth({ x: planned.x, z: planned.z })) <=
      WHEAT_FIELD_EJECT_SPEED_RATIO
  ) {
    ejectFromWheatField(state, planned);
    return;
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

    const space = workerCarrySpace(state, capacity);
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

  const carrySpace = workerCarrySpace(state, capacity);
  const pickup = Math.min(carrySpace, state.kitchen.cooked);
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

function visitTrashBin(state: GameState, events: SimulationEvent[]): boolean {
  const position: Vec2 = { x: state.worker.x, z: state.worker.z };
  // Measure to the bin's footprint so the large interaction radius feels right.
  const nearTrash =
    distanceToRect(position, {
      ...FARM_LAYOUT.trash,
      halfWidth: 0.5,
      halfDepth: 0.5,
    }) <= TRASH_INTERACTION_RADIUS;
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
  if (state.buildings.barnBuilt) {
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
  // The bin also receives the stand's spoiled stock, which is too far away to
  // fall inside the nearby interaction radius when the worker stands at the
  // bin. Clearing it here keeps spoiled specialty goods from blocking sales.
  const trashedStand = discardStockRotten(state, state.market.stand);
  if (trashedStand > 0) {
    events.push({
      type: 'egg-transfer',
      from: FARM_LAYOUT.market,
      to: FARM_LAYOUT.trash,
      toTarget: 'trash',
      count: trashedStand,
      cooked: false,
    });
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

  cutWheatAtWorker(state, events, dt);
  depositWheatAtSilo(state, events);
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

export { moveWorker, updateWorkerInteractions };
