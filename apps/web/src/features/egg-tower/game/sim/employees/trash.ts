import {
  distanceBetween,
  getCoopFrontPoint,
  getEmployeeCarryCapacity,
} from '../../config';
import type {
  EmployeeState,
  GameState,
  RottenSource,
  SimulationEvent,
  Vec2,
} from '../../types';
import {
  ACTION_PAUSE,
  employeeCarriedTotal,
  employeeSpeed,
  hasArrived,
  idle,
  isHeadingTo,
  kitchenPoint,
  moveAlongPath,
  PICKUP_RADIUS,
  setDestination,
  standPoint,
  trashPoint,
  waitForPause,
} from '../sim-employees';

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
  if (state.buildings.barnBuilt) {
    consider(
      'kitchen',
      kitchenPoint(),
      Math.floor(
        state.kitchen.rawRotten +
          state.kitchen.cookedRotten +
          state.kitchen.cornbreadRotten +
          state.kitchen.cheeseRotten +
          state.kitchen.butterRotten +
          state.kitchen.milkRotten,
      ),
    );
  }
  consider(
    'stand',
    standPoint(),
    Math.floor(
      state.market.stand.rawRotten +
        state.market.stand.cookedRotten +
        state.market.stand.cornbreadRotten +
        state.market.stand.cheeseRotten +
        state.market.stand.butterRotten,
    ),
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
  const capacity = getEmployeeCarryCapacity(state.upgrades, employee.id);
  const space = Math.max(0, capacity - employeeCarriedTotal(employee));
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
        product: 'rawEgg',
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
    idle(employee);
    employee.rottenSource = null;
    return;
  }
  if (distanceBetween(employee, sourcePoint) > PICKUP_RADIUS) {
    if (!isHeadingTo(employee, sourcePoint)) {
      setDestination(employee, sourcePoint, state);
    }
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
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
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  dumpRottenAtTrash(state, employee, events);
  idle(employee);
}

function startTrashGoal(
  state: GameState,
  employee: EmployeeState,
  _dt: number,
): void {
  const source = nearestRottenSource(state, employee);
  if (!source) {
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

export function stepTrashCollector(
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
