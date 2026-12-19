import { getActiveObstacles } from './collision';
import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  type AutomationId,
  distanceBetween,
  FARM_LAYOUT,
  getCoopEggCapacity,
  getCoopFrontPoint,
  getDerivedStats,
  getTrashPoint,
  SPINE_X,
  STATION_POINTS,
} from './config';
import { stepRot } from './rot';
import { sellStandToCustomer } from './sim-sales';
import type {
  EmployeeState,
  GameState,
  RottenSource,
  SimulationEvent,
  Vec2,
} from './types';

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
      rottenSource: null,
      path: [],
      carriedRaw: 0,
      carriedCooked: 0,
      carriedRotten: 0,
      carriedRotTimer: 0,
      timer: 0,
    };
  };
  return {
    autoCollector: create('autoCollector'),
    autoCook: create('autoCook'),
    marketRunner: create('marketRunner'),
    autoTrash: create('autoTrash'),
  };
}

function resetEmployee(employee: EmployeeState): EmployeeState {
  const definition = AUTOMATION_DEFINITIONS[employee.id];
  return {
    ...employee,
    x: definition.home.x,
    z: definition.home.z,
    facing: 0,
    goal: 'idle',
    targetCoop: 0,
    rottenSource: null,
    path: [],
    carriedRaw: 0,
    carriedCooked: 0,
    carriedRotten: 0,
    carriedRotTimer: 0,
    timer: 0,
  };
}

/**
 * Fires a hired employee with no refund. Carried fresh eggs are returned to
 * their nearest source stock (any overflow is discarded) and carried rotten
 * eggs go straight to the trash. The employee resets to their home spot.
 */
export function fireEmployee(state: GameState, id: AutomationId): GameState {
  if (!state.automation[id]) {
    return state;
  }
  const employee = state.employees[id];
  let trashed = 0;
  let nextCoops = state.coops;
  let nextKitchen = state.kitchen;
  if (employee) {
    trashed += Math.floor(employee.carriedRotten);
    const derived = getDerivedStats(state.upgrades);
    if (id === 'autoCollector') {
      const coopIndex = state.coops.findIndex((entry) => entry.unlocked);
      const coop = state.coops[coopIndex];
      if (coop) {
        const room = Math.max(
          0,
          getCoopEggCapacity(coop.storageLevel) - coop.eggs - coop.rotten,
        );
        const returned = Math.min(
          room,
          Math.floor(employee.carriedRaw + employee.carriedCooked),
        );
        trashed +=
          Math.floor(employee.carriedRaw + employee.carriedCooked) - returned;
        nextCoops = state.coops.map((entry, index) =>
          index === coopIndex
            ? { ...entry, eggs: entry.eggs + returned }
            : entry,
        );
      } else {
        trashed += Math.floor(employee.carriedRaw + employee.carriedCooked);
      }
    } else {
      const raw = Math.floor(employee.carriedRaw);
      const cooked = Math.floor(employee.carriedCooked);
      const rawRoom = Math.max(
        0,
        derived.kitchenRawCapacity -
          state.kitchen.raw -
          state.kitchen.rawRotten,
      );
      const cookedRoom = Math.max(
        0,
        derived.kitchenCookedCapacity -
          state.kitchen.cooked -
          state.kitchen.cookedRotten,
      );
      const returnedRaw = Math.min(rawRoom, raw);
      const returnedCooked = Math.min(cookedRoom, cooked);
      trashed += raw - returnedRaw + (cooked - returnedCooked);
      nextKitchen = {
        ...state.kitchen,
        raw: state.kitchen.raw + returnedRaw,
        cooked: state.kitchen.cooked + returnedCooked,
      };
    }
  }
  return {
    ...state,
    automation: { ...state.automation, [id]: false },
    employees: employee
      ? { ...state.employees, [id]: resetEmployee(employee) }
      : state.employees,
    coops: nextCoops,
    kitchen: nextKitchen,
    stats: {
      ...state.stats,
      eggsTrashed: state.stats.eggsTrashed + trashed,
    },
  };
}

export function updateEmployeeCarryRot(
  employee: EmployeeState,
  dt: number,
): number {
  const result = stepRot(
    employee.carriedRaw + employee.carriedCooked,
    employee.carriedRotten,
    employee.carriedRotTimer,
    dt,
  );
  if (result.rotted <= 0) {
    employee.carriedRotTimer = result.timer;
    return 0;
  }
  // Spoil the oldest raw eggs first, then cooked ones.
  let spoil = result.rotted;
  const rawSpoil = Math.min(employee.carriedRaw, spoil);
  employee.carriedRaw -= rawSpoil;
  spoil -= rawSpoil;
  if (spoil > 0) {
    employee.carriedCooked = Math.max(0, employee.carriedCooked - spoil);
  }
  employee.carriedRotten += result.rotted;
  employee.carriedRotTimer = result.timer;
  return result.rotted;
}

function employeeSpeed(state: GameState): number {
  return getDerivedStats(state.upgrades).employeeSpeed;
}

function kitchenPoint(): Vec2 {
  return {
    x: FARM_LAYOUT.kitchen.x + 2.15,
    z: FARM_LAYOUT.kitchen.z + 0.25,
  };
}

function trashPoint(): Vec2 {
  return getTrashPoint();
}

function standPoint(): Vec2 {
  return STATION_POINTS.stand;
}

function segmentBlocked(from: Vec2, to: Vec2, state: GameState): boolean {
  // Sample the straight segment against blocking footprints so short adjacent
  // trips stay direct while long ones detour along the central spine.
  const obstacles = getActiveObstacles(state.coops, state.skyscraperLevel);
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
    derived.queueStandCapacity -
      stand.raw -
      stand.cooked -
      stand.rawRotten -
      stand.cookedRotten,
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
  const derived = getDerivedStats(state.upgrades);
  const coop = state.coops[employee.targetCoop];
  if (!coop?.unlocked) {
    return;
  }
  const space =
    derived.employeeCapacity - employee.carriedRaw - employee.carriedCooked;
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
  const room = Math.max(
    0,
    derived.kitchenRawCapacity - state.kitchen.raw - state.kitchen.rawRotten,
  );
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
  // The picker only ferries coop eggs to the barn kitchen; if the kitchen is
  // full it waits near the barn until room opens up.
  employee.goal = 'deliver-kitchen';
  employee.timer = ACTION_PAUSE;
  setDestination(employee, kitchenPoint(), state);
}

function startCollectorGoal(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  const derived = getDerivedStats(state.upgrades);
  if (employee.carriedRaw >= derived.employeeCapacity) {
    nextCollectorGoal(state, employee);
    return;
  }
  const home = AUTOMATION_DEFINITIONS.autoCollector.home;
  const coopIndex = pickNearestEggCoop(state, employee);
  if (coopIndex < 0) {
    if (distanceBetween(employee, home) > HOME_RADIUS) {
      setDestination(employee, home, state);
      moveAlongPath(employee, employeeSpeed(state), dt);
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
    moveAlongPath(employee, employeeSpeed(state), dt);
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
    moveAlongPath(employee, employeeSpeed(state), dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  if (employee.goal === 'deliver-kitchen') {
    deliverToKitchen(state, employee, events);
    employee.goal = employee.carriedRaw > 0 ? 'deliver-kitchen' : 'idle';
    if (employee.carriedRaw > 0) {
      employee.timer = ACTION_PAUSE;
    }
    return;
  }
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
  if (employee.goal === 'deliver-kitchen') {
    stepCollectorDelivering(state, employee, dt, events);
  }
}

function cookAtWindow(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  const kitchen = kitchenPoint();
  if (distanceBetween(employee, kitchen) > ARRIVE_DISTANCE) {
    if (!isHeadingTo(employee, kitchen)) {
      setDestination(employee, kitchen, state);
    }
    moveAlongPath(employee, employeeSpeed(state), dt);
    return;
  }
  // The cook only works the barn window while raw eggs wait and cooked
  // storage has room; the carrier hauls finished eggs to the stand.
  const derived = getDerivedStats(state.upgrades);
  const hasWork =
    state.kitchen.raw > 0 &&
    state.kitchen.cooked + state.kitchen.cookedRotten <
      derived.kitchenCookedCapacity;
  if (!hasWork) {
    employee.goal = 'idle';
  }
}

function stepCook(state: GameState, employee: EmployeeState, dt: number): void {
  cookAtWindow(state, employee, dt);
}

function runnerSource(state: GameState): Vec2 | null {
  const { kitchen } = state;
  return kitchen.cooked + kitchen.raw > 0 ? kitchenPoint() : null;
}

function takeFromSource(state: GameState, employee: EmployeeState): number {
  const capacity = getDerivedStats(state.upgrades).employeeCapacity;
  const stock = state.kitchen;
  const cooked = Math.min(stock.cooked, capacity);
  const raw = Math.min(stock.raw, capacity - cooked);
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
  if (distanceBetween(employee, sourcePoint) <= PICKUP_RADIUS) {
    return;
  }
  if (!isHeadingTo(employee, sourcePoint)) {
    setDestination(employee, sourcePoint, state);
  }
  moveAlongPath(employee, employeeSpeed(state), dt);
}

function pickUpRunnerLoad(
  state: GameState,
  employee: EmployeeState,
  sourcePoint: Vec2,
  events: SimulationEvent[],
): void {
  const picked = takeFromSource(state, employee);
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
  employee.goal = 'deliver-stand';
  setDestination(employee, standPoint(), state);
}

function runnerDeliverAtStand(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (!hasArrived(employee)) {
    moveAlongPath(employee, employeeSpeed(state), dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  depositEggsAtStand(state, employee, events);
  // The stand serves any waiting front customer right away.
  const front = state.market.customers.find(
    (customer) => customer.phase === 'waiting' && customer.remaining > 0,
  );
  if (front && state.market.stand.raw + state.market.stand.cooked > 0) {
    sellStandToCustomer(state, events);
  }
  employee.goal = 'idle';
  employee.timer = ACTION_PAUSE;
}

function stepRunner(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  const hasLoad = employee.carriedRaw + employee.carriedCooked > 0;

  if (employee.goal === 'deliver-stand') {
    runnerDeliverAtStand(state, employee, dt, events);
    return;
  }
  if (hasLoad) {
    employee.goal = 'deliver-stand';
    employee.timer = 0;
    setDestination(employee, standPoint(), state);
    moveAlongPath(employee, employeeSpeed(state), dt);
    return;
  }
  const sourcePoint = runnerSource(state);
  if (!sourcePoint) {
    const home = AUTOMATION_DEFINITIONS.marketRunner.home;
    if (distanceBetween(employee, home) > HOME_RADIUS) {
      setDestination(employee, home, state);
      moveAlongPath(employee, employeeSpeed(state), dt);
    }
    return;
  }
  if (distanceBetween(employee, sourcePoint) > PICKUP_RADIUS) {
    moveRunnerToSource(state, employee, sourcePoint, dt);
    return;
  }
  pickUpRunnerLoad(state, employee, sourcePoint, events);
}

function rottenAvailableAt(coop: { rotten: number } | undefined): number {
  return coop ? Math.floor(coop.rotten) : 0;
}

function nearestRottenSource(
  state: GameState,
  employee: EmployeeState,
): RottenSource | null {
  let best: RottenSource | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  const consider = (source: RottenSource, point: Vec2, count: number) => {
    if (count <= 0) {
      return;
    }
    const distance = distanceBetween(employee, point);
    if (distance < bestDistance) {
      best = source;
      bestDistance = distance;
    }
  };
  for (const coop of state.coops) {
    if (coop.unlocked && rottenAvailableAt(coop) > 0) {
      consider('coop', getCoopFrontPoint(coop), rottenAvailableAt(coop));
    }
  }
  consider(
    'kitchen',
    kitchenPoint(),
    Math.floor(state.kitchen.rawRotten + state.kitchen.cookedRotten),
  );
  consider(
    'stand',
    standPoint(),
    Math.floor(state.market.stand.rawRotten + state.market.stand.cookedRotten),
  );
  return best;
}

function pickNearestRottenCoop(
  state: GameState,
  employee: EmployeeState,
): number {
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  state.coops.forEach((coop, index) => {
    if (!coop.unlocked || rottenAvailableAt(coop) <= 0) {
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

function sourcePointForRotten(
  state: GameState,
  employee: EmployeeState,
): Vec2 | null {
  if (employee.rottenSource === 'kitchen') {
    return kitchenPoint();
  }
  if (employee.rottenSource === 'stand') {
    return standPoint();
  }
  if (employee.rottenSource === 'coop') {
    const coop = state.coops[employee.targetCoop];
    return coop ? getCoopFrontPoint(coop) : null;
  }
  return null;
}

function pickUpRottenEggs(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const capacity = getDerivedStats(state.upgrades).employeeCapacity;
  const space = Math.max(0, capacity - employee.carriedRotten);
  if (space <= 0) {
    return;
  }
  const from = sourcePointForRotten(state, employee);
  let picked = 0;
  if (employee.rottenSource === 'kitchen') {
    const raw = Math.min(space, Math.floor(state.kitchen.rawRotten));
    state.kitchen.rawRotten -= raw;
    const cooked = Math.min(
      space - raw,
      Math.floor(state.kitchen.cookedRotten),
    );
    state.kitchen.cookedRotten -= cooked;
    picked = raw + cooked;
  } else if (employee.rottenSource === 'stand') {
    const raw = Math.min(space, Math.floor(state.market.stand.rawRotten));
    state.market.stand.rawRotten -= raw;
    const cooked = Math.min(
      space - raw,
      Math.floor(state.market.stand.cookedRotten),
    );
    state.market.stand.cookedRotten -= cooked;
    picked = raw + cooked;
  } else if (employee.rottenSource === 'coop') {
    const coop = state.coops[employee.targetCoop];
    if (coop) {
      const take = Math.min(space, Math.floor(coop.rotten));
      coop.rotten -= take;
      picked = take;
    }
  }
  if (picked > 0) {
    employee.carriedRotten += picked;
    if (from) {
      events.push({
        type: 'egg-transfer',
        from,
        to: { x: employee.x, z: employee.z },
        toTarget: 'employee',
        count: picked,
        cooked: false,
      });
    }
  }
}

function dumpRottenAtTrash(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const trashed = Math.floor(employee.carriedRotten);
  if (trashed <= 0) {
    return;
  }
  employee.carriedRotten -= trashed;
  state.stats.eggsTrashed += trashed;
  events.push({
    type: 'egg-transfer',
    from: { x: employee.x, z: employee.z },
    to: trashPoint(),
    toTarget: 'trash',
    count: trashed,
    cooked: false,
  });
}

function stepTrashCollecting(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  const sourcePoint = sourcePointForRotten(state, employee);
  if (!sourcePoint) {
    employee.goal = 'idle';
    employee.rottenSource = null;
    return;
  }
  if (distanceBetween(employee, sourcePoint) > PICKUP_RADIUS) {
    if (!isHeadingTo(employee, sourcePoint)) {
      setDestination(employee, sourcePoint, state);
    }
    moveAlongPath(employee, employeeSpeed(state), dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  pickUpRottenEggs(state, employee, events);
  employee.rottenSource = null;
  employee.goal =
    Math.floor(employee.carriedRotten) > 0 ? 'deliver-trash' : 'idle';
  employee.timer = ACTION_PAUSE;
}

function stepTrashDelivering(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  const trash = trashPoint();
  if (!hasArrived(employee)) {
    if (!isHeadingTo(employee, trash)) {
      setDestination(employee, trash, state);
    }
    moveAlongPath(employee, employeeSpeed(state), dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  dumpRottenAtTrash(state, employee, events);
  employee.goal = 'idle';
  employee.timer = ACTION_PAUSE;
}

function startTrashGoal(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  const source = nearestRottenSource(state, employee);
  if (!source) {
    const home = AUTOMATION_DEFINITIONS.autoTrash.home;
    if (distanceBetween(employee, home) > HOME_RADIUS) {
      if (!isHeadingTo(employee, home)) {
        setDestination(employee, home, state);
      }
      moveAlongPath(employee, employeeSpeed(state), dt);
    }
    return;
  }
  employee.goal = 'collect-rotten';
  employee.rottenSource = source;
  if (source === 'coop') {
    employee.targetCoop = pickNearestRottenCoop(state, employee);
  }
  const point = sourcePointForRotten(state, employee);
  if (point) {
    setDestination(employee, point, state);
  }
}

function stepTrashCollector(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (employee.goal === 'deliver-trash') {
    stepTrashDelivering(state, employee, dt, events);
    return;
  }
  if (employee.goal === 'collect-rotten') {
    stepTrashCollecting(state, employee, dt, events);
    return;
  }
  if (Math.floor(employee.carriedRotten) > 0) {
    employee.goal = 'deliver-trash';
    employee.timer = 0;
    setDestination(employee, trashPoint(), state);
    stepTrashDelivering(state, employee, dt, events);
    return;
  }
  startTrashGoal(state, employee, dt);
}

const EMPLOYEE_STEPS: Record<AutomationId, EmployeeStep> = {
  autoCollector: stepCollector,
  autoCook: stepCook,
  marketRunner: stepRunner,
  autoTrash: stepTrashCollector,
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
    const rotted = updateEmployeeCarryRot(employee, dt);
    if (rotted > 0) {
      state.stats.eggsRotten += rotted;
    }
    EMPLOYEE_STEPS[id](state, employee, dt, events);
  }
}
