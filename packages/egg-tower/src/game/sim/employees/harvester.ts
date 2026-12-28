import { farmConfig, simulationConfig } from '#/config';
import {
  clampToFarmBounds,
  distanceBetween,
  getDerivedStats,
  getSiloCapacity,
} from '#/game/derived-stats';
import type { AutomationId } from '#/game/progression';
import {
  employeeSpace,
  employeeSpeed,
  hasReached,
  idle,
  moveAlongPath,
  setDestination,
  setEmployeeGoal,
  siloPoint,
  waitForPause,
} from '#/game/sim/sim-employees';
import type {
  EmployeeState,
  GameState,
  SimulationEvent,
  Vec2,
} from '#/game/types';

/* ----------------------------- Harvester ----------------------------- */

/** Upgrade-track level that owns the harvester machine (first purchase). */

/**
 * The harvester is a tracked machine that is deliberately not a hard collision
 * obstacle (paths and the worker never route around it). It only nudges itself
 * apart from nearby actors so bodies do not stack indefinitely.
 */
function softSeparation(state: GameState, employee: EmployeeState): void {
  const others: { id?: AutomationId; x: number; z: number }[] = [state.worker];
  for (const other of Object.values(state.employees)) {
    if (other.id !== employee.id && state.automation[other.id]) {
      others.push(other);
    }
  }
  let x = employee.x;
  let z = employee.z;
  for (const other of others) {
    const dx = x - other.x;
    const dz = z - other.z;
    const distance = Math.hypot(dx, dz);
    if (distance >= simulationConfig.harvester.softSeparationRadius) {
      continue;
    }
    const nx = distance > 1e-4 ? dx / distance : 1;
    const nz = distance > 1e-4 ? dz / distance : 0;
    const push =
      ((simulationConfig.harvester.softSeparationRadius - distance) /
        simulationConfig.harvester.softSeparationRadius) *
      simulationConfig.harvester.softSeparationPush;
    x += nx * push;
    z += nz * push;
  }
  if (x !== employee.x || z !== employee.z) {
    const clamped = clampToFarmBounds({ x, z });
    employee.x = clamped.x;
    employee.z = clamped.z;
  }
}

function harvesterFindMatureWheat(
  state: GameState,
  employee: EmployeeState,
): number {
  let best = -1;
  let bestDist = Infinity;
  state.buildings.wheatField.forEach((clump, index) => {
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
    getSiloCapacity(state.buildings.silo.level) - state.buildings.silo.wheat,
  );
}

/** Route target for the harvester's current goal. */
function harvesterGoalPoint(state: GameState, employee: EmployeeState): Vec2 {
  if (employee.goal === 'cut-wheat') {
    const clump = state.buildings.wheatField[employee.wheatTarget];
    if (clump) {
      return { x: clump.x, z: clump.z };
    }
  }
  return siloPoint();
}

function harvesterAssignGoal(state: GameState, employee: EmployeeState): void {
  if (employee.carriedWheat > 0) {
    // Stand still while the silo is full; retry once it has room.
    if (harvesterSiloRoom(state) <= 0) {
      idle(employee);
      return;
    }
    setEmployeeGoal(employee, 'deliver-silo');
    employee.timer = 0;
    setDestination(employee, siloPoint(), state);
    return;
  }
  const clumpIndex =
    harvesterSiloRoom(state) > 0
      ? harvesterFindMatureWheat(state, employee)
      : -1;
  if (clumpIndex >= 0 && employeeSpace(state, employee) > 0) {
    const clump = state.buildings.wheatField[clumpIndex];
    if (clump) {
      setEmployeeGoal(employee, 'cut-wheat');
      employee.wheatTarget = clumpIndex;
      employee.timer = 0;
      setDestination(employee, clump, state);
      return;
    }
  }
  idle(employee);
}

function harvesterCutWheat(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const clumpIndex = employee.wheatTarget;
  const clump = state.buildings.wheatField[clumpIndex];
  if (!clump || clump.regrowTimer > 0) {
    idle(employee);
    return;
  }
  const derived = getDerivedStats(state.upgrades);
  const space = employeeSpace(state, employee);
  const take = Math.min(farmConfig.wheat.perCut * derived.wheatYield, space);
  if (take > 0) {
    clump.regrowTimer = derived.wheatRegrowSeconds;
    employee.carriedWheat += take;
    state.stats.wheatHarvested += take;
    events.push({
      type: 'egg-transfer',
      from: { x: clump.x, z: clump.z },
      to: { x: employee.x, z: employee.z },
      toTarget: 'employee',
      count: take,
      cooked: false,
      product: 'wheat',
    });
  }
  setEmployeeGoal(employee, 'deliver-silo');
  employee.timer = 0;
  setDestination(employee, siloPoint(), state);
}

function harvesterDepositWheat(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const silo = siloPoint();
  const room = Math.max(
    0,
    getSiloCapacity(state.buildings.silo.level) - state.buildings.silo.wheat,
  );
  const deposit = Math.min(Math.floor(employee.carriedWheat), room);
  if (deposit > 0) {
    employee.carriedWheat -= deposit;
    state.buildings.silo.wheat += deposit;
    events.push({
      type: 'egg-transfer',
      from: { x: employee.x, z: employee.z },
      to: silo,
      toTarget: 'silo',
      count: deposit,
      cooked: false,
      product: 'wheat',
    });
  }
}

function stepHarvesterCore(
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
  if (!hasReached(employee, harvesterGoalPoint(state, employee))) {
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  switch (employee.goal) {
    case 'cut-wheat':
      harvesterCutWheat(state, employee, events);
      return;
    case 'deliver-silo':
      harvesterDepositWheat(state, employee, events);
      setEmployeeGoal(employee, 'idle');
      employee.timer = simulationConfig.employees.actionPauseSeconds;
      return;
    default:
      setEmployeeGoal(employee, 'idle');
  }
}

export function stepHarvester(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  // The machine is owned by the `harvester` upgrade track: without a bought
  // level it neither drives nor harvests, and it never walks home.
  if (state.upgrades.harvester < simulationConfig.harvester.minLevel) {
    idle(employee);
    return;
  }
  stepHarvesterCore(state, employee, dt, events);
  softSeparation(state, employee);
}
