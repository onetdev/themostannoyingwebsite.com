import {
  CORN_PER_CUT,
  DAIRY_PRODUCT_CAPACITY,
  distanceBetween,
  FARM_LAYOUT,
  getDerivedStats,
  getSiloCapacity,
} from '../../config';
import type { EmployeeState, GameState, SimulationEvent } from '../../types';
import {
  ACTION_PAUSE,
  dairyPoint,
  employeeSpace,
  employeeSpeed,
  hasArrived,
  idle,
  kitchenPoint,
  moveAlongPath,
  setDestination,
  siloPoint,
  waitForPause,
} from '../sim-employees';

/* ----------------------------- Farmhand ----------------------------- */

function farmhandFindMatureCorn(
  state: GameState,
  employee: EmployeeState,
): number {
  let best = -1;
  let bestDist = Infinity;
  state.buildings.cornfield.forEach((clump, index) => {
    if (clump.regrowTimer > 0) {
      return;
    }
    const dist = distanceBetween(employee, clump);
    if (dist < bestDist) {
      best = index;
      bestDist = dist;
    }
  });
  return best;
}

function farmhandCanCut(state: GameState): boolean {
  return state.buildings.scythe && state.buildings.silo.built;
}

function siloRoom(state: GameState): number {
  return Math.max(
    0,
    getSiloCapacity(state.buildings.silo.level) - state.buildings.silo.corn,
  );
}

function farmhandCanMilk(state: GameState): boolean {
  return (
    state.buildings.dairy.built &&
    state.buildings.barnBuilt &&
    state.buildings.dairy.milk >= 1 &&
    DAIRY_PRODUCT_CAPACITY - state.kitchen.milk - state.kitchen.milkRotten > 0
  );
}

/** Picks the next farmhand job and sets its destination when a job starts. */
function farmhandAssignGoal(state: GameState, employee: EmployeeState): void {
  if (employee.carriedCorn > 0) {
    // Stand still while the silo is full; retry once it has room.
    if (siloRoom(state) <= 0) {
      idle(employee);
      return;
    }
    employee.goal = 'deliver-silo';
    employee.timer = 0;
    setDestination(employee, siloPoint(), state);
    return;
  }
  if (employee.carriedMilk > 0) {
    // Stand still while the barn's milk store is full.
    if (
      DAIRY_PRODUCT_CAPACITY - state.kitchen.milk - state.kitchen.milkRotten <=
      0
    ) {
      idle(employee);
      return;
    }
    employee.goal = 'deliver-barn';
    employee.timer = 0;
    setDestination(employee, kitchenPoint(), state);
    return;
  }
  if (farmhandCanMilk(state) && employeeSpace(state, employee) > 0) {
    employee.goal = 'collect-milk';
    employee.timer = 0;
    setDestination(employee, dairyPoint(), state);
    return;
  }
  const clumpIndex =
    farmhandCanCut(state) && siloRoom(state) > 0
      ? farmhandFindMatureCorn(state, employee)
      : -1;
  if (clumpIndex >= 0 && employeeSpace(state, employee) > 0) {
    const clump = state.buildings.cornfield[clumpIndex];
    if (clump) {
      employee.goal = 'cut-corn';
      employee.cornTarget = clumpIndex;
      employee.timer = 0;
      setDestination(employee, clump, state);
      return;
    }
  }
  idle(employee);
}

function farmhandMoveStep(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): boolean {
  if (!hasArrived(employee)) {
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return true;
  }
  return false;
}

function farmhandDepositCorn(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const silo = siloPoint();
  const room = Math.max(
    0,
    getSiloCapacity(state.buildings.silo.level) - state.buildings.silo.corn,
  );
  const deposit = Math.min(Math.floor(employee.carriedCorn), room);
  if (deposit > 0) {
    employee.carriedCorn -= deposit;
    state.buildings.silo.corn += deposit;
    state.stats.cornHarvested += deposit;
    events.push({
      type: 'egg-transfer',
      from: { x: employee.x, z: employee.z },
      to: silo,
      toTarget: 'silo',
      count: deposit,
      cooked: false,
      product: 'corn',
    });
  }
}

function employeeCutCorn(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const clumpIndex = employee.cornTarget;
  const clump = state.buildings.cornfield[clumpIndex];
  if (!clump || clump.regrowTimer > 0) {
    idle(employee);
    return;
  }
  const derived = getDerivedStats(state.upgrades);
  const space = employeeSpace(state, employee);
  const take = Math.min(CORN_PER_CUT * derived.cornYield, space);
  if (take > 0) {
    clump.regrowTimer = derived.cornRegrowSeconds;
    employee.carriedCorn += take;
    state.stats.cornHarvested += take;
    events.push({
      type: 'egg-transfer',
      from: { x: clump.x, z: clump.z },
      to: { x: employee.x, z: employee.z },
      toTarget: 'employee',
      count: take,
      cooked: false,
      product: 'corn',
    });
  }
  employee.goal = 'deliver-silo';
  employee.timer = 0;
  setDestination(employee, siloPoint(), state);
}

function farmhandCollectMilk(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const space = employeeSpace(state, employee);
  const take = Math.floor(Math.min(space, state.buildings.dairy.milk));
  if (take > 0) {
    state.buildings.dairy.milk -= take;
    employee.carriedMilk += take;
    state.stats.milkCollected += take;
    events.push({
      type: 'egg-transfer',
      from: { x: FARM_LAYOUT.dairy.x, z: FARM_LAYOUT.dairy.z },
      to: { x: employee.x, z: employee.z },
      toTarget: 'employee',
      count: take,
      cooked: false,
      product: 'milk',
    });
  }
  employee.goal = 'deliver-barn';
  employee.timer = 0;
  setDestination(employee, kitchenPoint(), state);
}

function farmhandDepositMilk(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const room = Math.max(
    0,
    DAIRY_PRODUCT_CAPACITY - state.kitchen.milk - state.kitchen.milkRotten,
  );
  const deposit = Math.min(Math.floor(employee.carriedMilk), room);
  if (deposit > 0) {
    employee.carriedMilk -= deposit;
    state.kitchen.milk += deposit;
    events.push({
      type: 'egg-transfer',
      from: { x: employee.x, z: employee.z },
      to: kitchenPoint(),
      toTarget: 'kitchen',
      count: deposit,
      cooked: true,
      product: 'milk',
    });
  }
}

export function stepFarmhand(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (employee.goal === 'idle') {
    farmhandAssignGoal(state, employee);
  }
  if (employee.goal === 'idle') {
    return;
  }
  if (farmhandMoveStep(state, employee, dt)) {
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  switch (employee.goal) {
    case 'cut-corn':
      employeeCutCorn(state, employee, events);
      return;
    case 'deliver-silo':
      farmhandDepositCorn(state, employee, events);
      employee.goal = 'idle';
      employee.timer = ACTION_PAUSE;
      return;
    case 'collect-milk':
      farmhandCollectMilk(state, employee, events);
      return;
    case 'deliver-barn':
      farmhandDepositMilk(state, employee, events);
      employee.goal = 'idle';
      employee.timer = ACTION_PAUSE;
      return;
    default:
      employee.goal = 'idle';
  }
}
