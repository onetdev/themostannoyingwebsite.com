import {
  CORN_PER_CUT,
  distanceBetween,
  getDerivedStats,
  getSiloCapacity,
} from '../../config';
import type { EmployeeState, GameState, SimulationEvent } from '../../types';
import {
  ACTION_PAUSE,
  employeeSpace,
  employeeSpeed,
  hasArrived,
  idle,
  moveAlongPath,
  setDestination,
  siloPoint,
  waitForPause,
} from '../sim-employees';

/* ----------------------------- Harvester ----------------------------- */

function harvesterFindMatureCorn(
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

function harvesterSiloRoom(state: GameState): number {
  return Math.max(
    0,
    getSiloCapacity(state.buildings.silo.level) - state.buildings.silo.corn,
  );
}

function harvesterAssignGoal(state: GameState, employee: EmployeeState): void {
  if (employee.carriedCorn > 0) {
    // Stand still while the silo is full; retry once it has room.
    if (harvesterSiloRoom(state) <= 0) {
      idle(employee);
      return;
    }
    employee.goal = 'deliver-silo';
    employee.timer = 0;
    setDestination(employee, siloPoint(), state);
    return;
  }
  const clumpIndex =
    harvesterSiloRoom(state) > 0
      ? harvesterFindMatureCorn(state, employee)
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

function harvesterCutCorn(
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

function harvesterDepositCorn(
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

export function stepHarvester(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (!state.buildings.silo.built) {
    idle(employee);
    return;
  }
  if (employee.goal === 'idle') {
    harvesterAssignGoal(state, employee);
  }
  if (employee.goal === 'idle') {
    return;
  }
  if (!hasArrived(employee)) {
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  switch (employee.goal) {
    case 'cut-corn':
      harvesterCutCorn(state, employee, events);
      return;
    case 'deliver-silo':
      harvesterDepositCorn(state, employee, events);
      employee.goal = 'idle';
      employee.timer = ACTION_PAUSE;
      return;
    default:
      employee.goal = 'idle';
  }
}
