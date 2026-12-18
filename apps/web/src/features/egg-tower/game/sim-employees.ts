import { getActiveObstacles } from './collision';
import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  type AutomationId,
  distanceBetween,
  FARM_LAYOUT,
  getCoopFrontPoint,
  getDerivedStats,
  SPINE_X,
  STATION_POINTS,
} from './config';
import { sellToCustomer } from './sim-sales';
import type { EmployeeState, GameState, SimulationEvent, Vec2 } from './types';

const ARRIVE_DISTANCE = 0.12;
const PICKUP_RADIUS = 0.2;
const ACTION_PAUSE = 0.25;
const HOME_RADIUS = 0.3;
const PATH_CLEARANCE = 0.45;
const WAYPOINT_EPSILON = 0.05;
const MAX_PATH_STEPS = 8;

export function createEmployees(): Record<AutomationId, EmployeeState> {
  const create = (id: AutomationId): EmployeeState => {
    const { home } = AUTOMATION_DEFINITIONS[id];
    return {
      id,
      x: home.x,
      z: home.z,
      facing: 0,
      goal: 'idle',
      targetCoop: 0,
      path: [],
      carriedRaw: 0,
      carriedCooked: 0,
      timer: 0,
    };
  };
  return {
    autoCollector: create('autoCollector'),
    autoCook: create('autoCook'),
    marketRunner: create('marketRunner'),
  };
}

function kitchenPoint(): Vec2 {
  return {
    x: FARM_LAYOUT.kitchen.x + 2.15,
    z: FARM_LAYOUT.kitchen.z + 0.25,
  };
}

function standPoint(): Vec2 {
  return STATION_POINTS.stand;
}

function segmentBlocked(from: Vec2, to: Vec2, state: GameState): boolean {
  // Sample the straight segment against blocking footprints so short adjacent
  // trips stay direct while long ones detour along the central spine.
  const obstacles = getActiveObstacles(state.coops);
  const steps = Math.max(2, Math.ceil(distanceBetween(from, to) / 0.35));
  for (let index = 1; index < steps; index += 1) {
    const t = index / steps;
    const x = from.x + (to.x - from.x) * t;
    const z = from.z + (to.z - from.z) * t;
    const blocked = obstacles.some(
      (obstacle) =>
        x > obstacle.minX - PATH_CLEARANCE &&
        x < obstacle.maxX + PATH_CLEARANCE &&
        z > obstacle.minZ - PATH_CLEARANCE &&
        z < obstacle.maxZ + PATH_CLEARANCE,
    );
    if (blocked) {
      return true;
    }
  }
  return false;
}

function planPath(from: Vec2, to: Vec2, state: GameState): Vec2[] {
  if (!segmentBlocked(from, to, state)) {
    return [{ x: to.x, z: to.z }];
  }
  const path: Vec2[] = [];
  if (Math.abs(from.x - SPINE_X) > 1.2) {
    path.push({ x: SPINE_X, z: from.z });
  }
  if (Math.abs(to.x - SPINE_X) > 1.2) {
    path.push({ x: SPINE_X, z: to.z });
  }
  path.push({ x: to.x, z: to.z });
  return path;
}

function setDestination(
  employee: EmployeeState,
  target: Vec2,
  state: GameState,
): void {
  employee.path = planPath({ x: employee.x, z: employee.z }, target, state);
}

function isHeadingTo(employee: EmployeeState, target: Vec2): boolean {
  const waypoint = employee.path[employee.path.length - 1];
  return (
    waypoint !== undefined &&
    Math.hypot(waypoint.x - target.x, waypoint.z - target.z) < WAYPOINT_EPSILON
  );
}

function moveAlongPath(employee: EmployeeState, speed: number, dt: number) {
  let remaining = speed * dt;
  let safety = 0;
  while (remaining > 0 && employee.path.length > 0 && safety < MAX_PATH_STEPS) {
    safety += 1;
    const target = employee.path[0];
    if (!target) {
      break;
    }
    const deltaX = target.x - employee.x;
    const deltaZ = target.z - employee.z;
    const distance = Math.hypot(deltaX, deltaZ);
    if (distance > 0.01) {
      employee.facing = Math.atan2(deltaX, deltaZ);
    }
    if (distance <= remaining || distance < 1e-4) {
      employee.x = target.x;
      employee.z = target.z;
      employee.path.shift();
      remaining -= distance;
      continue;
    }
    employee.x += (deltaX / distance) * remaining;
    employee.z += (deltaZ / distance) * remaining;
    remaining = 0;
  }
}

function hasArrived(employee: EmployeeState): boolean {
  return employee.path.length === 0;
}

function waitForPause(employee: EmployeeState, dt: number): boolean {
  if (employee.timer <= 0) {
    return true;
  }
  employee.timer = Math.max(0, employee.timer - dt);
  return employee.timer <= 0;
}

function depositEggsAtStand(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const derived = getDerivedStats(state.upgrades);
  const stand = state.market.stand;
  const space = Math.max(
    0,
    derived.queueStandCapacity - stand.raw - stand.cooked,
  );
  const raw = Math.min(employee.carriedRaw, space);
  if (raw > 0) {
    employee.carriedRaw -= raw;
    stand.raw += raw;
    events.push({
      type: 'egg-transfer',
      from: { x: employee.x, z: employee.z },
      to: standPoint(),
      toTarget: 'stand',
      count: raw,
      cooked: false,
    });
  }
  const cooked = Math.min(employee.carriedCooked, space - raw);
  if (cooked > 0) {
    employee.carriedCooked -= cooked;
    stand.cooked += cooked;
    events.push({
      type: 'egg-transfer',
      from: { x: employee.x, z: employee.z },
      to: standPoint(),
      toTarget: 'stand',
      count: cooked,
      cooked: true,
    });
  }
}

function pickNearestEggCoop(state: GameState, employee: EmployeeState): number {
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  state.coops.forEach((coop, index) => {
    if (!coop.unlocked || coop.eggs <= 0) {
      return;
    }
    const distance = distanceBetween(employee, coop);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

function pickUpFromCoop(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const definition = AUTOMATION_DEFINITIONS.autoCollector;
  const coop = state.coops[employee.targetCoop];
  if (!coop?.unlocked) {
    return;
  }
  const space =
    definition.capacity - employee.carriedRaw - employee.carriedCooked;
  const take = Math.min(space, coop.eggs);
  if (take <= 0) {
    return;
  }
  coop.eggs -= take;
  employee.carriedRaw += take;
  state.stats.eggsCollected += take;
  events.push({
    type: 'egg-transfer',
    from: { x: coop.x, z: coop.z + 1.25 },
    to: { x: employee.x, z: employee.z },
    toTarget: 'employee',
    count: take,
    cooked: false,
  });
}

function deliverToKitchen(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const derived = getDerivedStats(state.upgrades);
  const room = Math.max(0, derived.kitchenRawCapacity - state.kitchen.raw);
  const deposit = Math.min(employee.carriedRaw, room);
  if (deposit <= 0) {
    return;
  }
  employee.carriedRaw -= deposit;
  state.kitchen.raw += deposit;
  events.push({
    type: 'egg-transfer',
    from: { x: employee.x, z: employee.z },
    to: kitchenPoint(),
    toTarget: 'kitchen',
    count: deposit,
    cooked: false,
  });
}

type EmployeeStep = (
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
) => void;

function nextCollectorGoal(state: GameState, employee: EmployeeState): void {
  const derived = getDerivedStats(state.upgrades);
  const kitchenRoom = derived.kitchenRawCapacity - state.kitchen.raw;
  employee.goal = kitchenRoom > 0 ? 'deliver-kitchen' : 'deliver-stand';
  employee.timer = ACTION_PAUSE;
  setDestination(
    employee,
    kitchenRoom > 0 ? kitchenPoint() : standPoint(),
    state,
  );
}

function startCollectorGoal(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  const definition = AUTOMATION_DEFINITIONS.autoCollector;
  if (employee.carriedRaw >= definition.capacity) {
    nextCollectorGoal(state, employee);
    return;
  }
  const coopIndex = pickNearestEggCoop(state, employee);
  if (coopIndex < 0) {
    if (distanceBetween(employee, definition.home) > HOME_RADIUS) {
      setDestination(employee, definition.home, state);
      moveAlongPath(employee, definition.speed, dt);
    }
    return;
  }
  employee.goal = 'collect';
  employee.targetCoop = coopIndex;
  const coop = state.coops[coopIndex];
  if (coop) {
    setDestination(employee, getCoopFrontPoint(coop), state);
  }
}

const stepCollectorAtCoop: EmployeeStep = (state, employee, dt, events) => {
  if (!hasArrived(employee)) {
    moveAlongPath(employee, AUTOMATION_DEFINITIONS.autoCollector.speed, dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  pickUpFromCoop(state, employee, events);
  nextCollectorGoal(state, employee);
};

const stepCollectorDelivering: EmployeeStep = (state, employee, dt, events) => {
  if (!hasArrived(employee)) {
    moveAlongPath(employee, AUTOMATION_DEFINITIONS.autoCollector.speed, dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  if (employee.goal === 'deliver-kitchen') {
    deliverToKitchen(state, employee, events);
    if (employee.carriedRaw > 0) {
      employee.goal = 'deliver-stand';
      setDestination(employee, standPoint(), state);
    } else {
      employee.goal = 'idle';
    }
    employee.timer = ACTION_PAUSE;
    return;
  }
  depositEggsAtStand(state, employee, events);
  employee.goal = 'idle';
  employee.timer = ACTION_PAUSE;
};

function stepCollector(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (employee.goal === 'idle') {
    startCollectorGoal(state, employee, dt);
  }
  if (employee.goal === 'collect') {
    stepCollectorAtCoop(state, employee, dt, events);
    return;
  }
  if (
    employee.goal === 'deliver-kitchen' ||
    employee.goal === 'deliver-stand'
  ) {
    stepCollectorDelivering(state, employee, dt, events);
  }
}

function cookAtWindow(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  const definition = AUTOMATION_DEFINITIONS.autoCook;
  const kitchen = kitchenPoint();
  if (distanceBetween(employee, kitchen) > ARRIVE_DISTANCE) {
    if (!isHeadingTo(employee, kitchen)) {
      setDestination(employee, kitchen, state);
    }
    moveAlongPath(employee, definition.speed, dt);
    return;
  }
  if (employee.carriedCooked > 0) {
    employee.goal = 'deliver-stand';
    setDestination(employee, standPoint(), state);
    return;
  }
  const derived = getDerivedStats(state.upgrades);
  const standSpace = Math.max(
    0,
    derived.queueStandCapacity -
      state.market.stand.raw -
      state.market.stand.cooked,
  );
  const pickup = Math.min(
    definition.capacity,
    state.kitchen.cooked,
    standSpace,
  );
  if (pickup <= 0) {
    return;
  }
  state.kitchen.cooked -= pickup;
  employee.carriedCooked += pickup;
  events.push({
    type: 'egg-transfer',
    from: {
      x: FARM_LAYOUT.kitchen.x + 2.15,
      z: FARM_LAYOUT.kitchen.z - 0.35,
    },
    to: { x: employee.x, z: employee.z },
    toTarget: 'employee',
    count: pickup,
    cooked: true,
  });
  employee.goal = 'deliver-stand';
  setDestination(employee, standPoint(), state);
  moveAlongPath(employee, definition.speed, dt);
}

function deliverCookToStand(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (!hasArrived(employee)) {
    moveAlongPath(employee, AUTOMATION_DEFINITIONS.autoCook.speed, dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  depositEggsAtStand(state, employee, events);
  employee.goal = 'idle';
  employee.timer = ACTION_PAUSE;
  setDestination(employee, kitchenPoint(), state);
}

function stepCook(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (employee.goal === 'deliver-stand') {
    deliverCookToStand(state, employee, dt, events);
    return;
  }
  cookAtWindow(state, employee, dt, events);
}

function runnerSource(state: GameState): Vec2 | null {
  const { stand } = state.market;
  const { kitchen } = state;
  if (stand.raw + stand.cooked > 0) {
    return standPoint();
  }
  if (kitchen.raw + kitchen.cooked > 0) {
    return kitchenPoint();
  }
  return null;
}

function takeFromSource(
  state: GameState,
  employee: EmployeeState,
  sourcePoint: Vec2,
): number {
  const definition = AUTOMATION_DEFINITIONS.marketRunner;
  const stock =
    sourcePoint === standPoint() ? state.market.stand : state.kitchen;
  const cooked = Math.min(stock.cooked, definition.capacity);
  const raw = Math.min(stock.raw, definition.capacity - cooked);
  stock.cooked -= cooked;
  stock.raw -= raw;
  employee.carriedCooked += cooked;
  employee.carriedRaw += raw;
  return cooked + raw;
}

function moveRunnerToSource(
  state: GameState,
  employee: EmployeeState,
  sourcePoint: Vec2,
  dt: number,
): void {
  const definition = AUTOMATION_DEFINITIONS.marketRunner;
  if (distanceBetween(employee, sourcePoint) <= PICKUP_RADIUS) {
    return;
  }
  if (!isHeadingTo(employee, sourcePoint)) {
    setDestination(employee, sourcePoint, state);
  }
  moveAlongPath(employee, definition.speed, dt);
}

function pickUpRunnerLoad(
  state: GameState,
  employee: EmployeeState,
  sourcePoint: Vec2,
  events: SimulationEvent[],
): void {
  const picked = takeFromSource(state, employee, sourcePoint);
  if (picked > 0) {
    events.push({
      type: 'egg-transfer',
      from: sourcePoint,
      to: { x: employee.x, z: employee.z },
      toTarget: 'employee',
      count: picked,
      cooked: employee.carriedCooked > 0 && employee.carriedRaw === 0,
    });
  }
  employee.goal = 'deliver-market';
  setDestination(employee, STATION_POINTS.market, state);
}

function runnerDeliverAtMarket(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  const definition = AUTOMATION_DEFINITIONS.marketRunner;
  if (!hasArrived(employee)) {
    moveAlongPath(employee, definition.speed, dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  sellToCustomer({
    state,
    user: 'runner',
    maxToSell: definition.capacity,
    events,
    employee,
    source: { x: employee.x, z: employee.z },
  });
  employee.goal = 'idle';
  employee.timer = ACTION_PAUSE;
}

function stepRunner(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  const definition = AUTOMATION_DEFINITIONS.marketRunner;
  const hasLoad = employee.carriedRaw + employee.carriedCooked > 0;

  if (employee.goal === 'deliver-market') {
    runnerDeliverAtMarket(state, employee, dt, events);
    return;
  }
  if (hasLoad) {
    employee.goal = 'deliver-market';
    employee.timer = 0;
    setDestination(employee, STATION_POINTS.market, state);
    moveAlongPath(employee, definition.speed, dt);
    return;
  }
  const sourcePoint = runnerSource(state);
  if (!sourcePoint) {
    if (distanceBetween(employee, definition.home) > HOME_RADIUS) {
      setDestination(employee, definition.home, state);
      moveAlongPath(employee, definition.speed, dt);
    }
    return;
  }
  if (distanceBetween(employee, sourcePoint) > PICKUP_RADIUS) {
    moveRunnerToSource(state, employee, sourcePoint, dt);
    return;
  }
  pickUpRunnerLoad(state, employee, sourcePoint, events);
}

const EMPLOYEE_STEPS: Record<AutomationId, EmployeeStep> = {
  autoCollector: stepCollector,
  autoCook: stepCook,
  marketRunner: stepRunner,
};

export function updateEmployees(
  state: GameState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (state.accounting.payrollUnpaid) {
    return;
  }
  for (const id of AUTOMATION_ORDER) {
    if (!state.automation[id]) {
      continue;
    }
    const employee = state.employees[id];
    if (!employee) {
      continue;
    }
    EMPLOYEE_STEPS[id](state, employee, dt, events);
  }
}
