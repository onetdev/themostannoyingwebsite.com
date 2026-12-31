import { simulationConfig } from '#/config';
import {
  clampWorkerToFarmBounds,
  getDerivedStats,
  getEmployeeCarryCapacity,
} from '#/game/derived-stats';
import {
  FARM_PATH_PATCHES,
  isPointOnPath,
  planDirtPath,
} from '#/game/layout/path-network';
import {
  FARM_BOUNDS,
  getBarnPoint,
  getBarnSiloPoint,
  getTrashPoint,
  STATION_POINTS,
} from '#/game/layout/positions';
import { buildNavGrid, NAV_WALK, planPath as planNavPath } from '#/game/nav';
import type { AutomationId } from '#/game/progression';
import { nextRandomBetween, nextRandomValue } from '#/game/rng';
import type {
  EmployeeGoal,
  EmployeeId,
  EmployeeState,
  GameState,
  SimulationEvent,
  Vec2,
} from '#/game/types';
import { buildSurfaceMap } from '#/game/world';
import { getActiveObstacles } from '../collision';
import { transitionEmployeeGoal } from '../state-machine/employee-goal';
import { employeeCarriedTotal } from './state';

export function employeeSpeed(state: GameState, id?: AutomationId): number {
  const base = getDerivedStats(state.upgrades).employeeSpeed;
  return id === 'harvester'
    ? base * simulationConfig.harvester.speedMultiplier
    : base;
}

export function kitchenPoint(): Vec2 {
  return getBarnPoint();
}

export function trashPoint(): Vec2 {
  return getTrashPoint();
}

export function standPoint(): Vec2 {
  return STATION_POINTS.stand;
}

export function siloPoint(): Vec2 {
  return getBarnSiloPoint();
}

function activeObstacles(state: GameState) {
  return getActiveObstacles(
    state.coops,
    state.dataCenterLevel,
    state.buildings,
    state.truck,
    state.lamps,
  );
}

function planWalkableGridPath(from: Vec2, to: Vec2, state: GameState): Vec2[] {
  const grid = buildNavGrid(buildSurfaceMap(state.islandSeed), state);
  const planned = planNavPath(grid, from, to, {
    mask: NAV_WALK,
    clearance: simulationConfig.worker.radius,
  });
  return planned?.path ?? [];
}

function planPath(from: Vec2, to: Vec2, state: GameState): Vec2[] {
  const planned = planDirtPath(from, to, activeObstacles(state));
  if (planned.length === 0) {
    // No dirt route exists (e.g. an unlocked building blocks every spur):
    // wait in place rather than walking across grass.
    return [];
  }
  // Crew roam the walkable farm while idle, so they may start a work route
  // off the dirt. Walk on the walkable grid back to the dirt entry first, then
  // follow the dirt route so they never cut through buildings.
  if (isPointOnPath(from, FARM_PATH_PATCHES, 0)) {
    return planned;
  }
  const entry = planned[0];
  if (!entry) {
    return planned;
  }
  const returnRoute = planWalkableGridPath(from, entry, state);
  return returnRoute.length > 0 ? [...returnRoute, ...planned] : planned;
}

/**
 * Plans a route for the harvester, which is a tracked field machine: unlike
 * the human helpers it may drive off the dirt network to reach the wheat
 * rows, routing around the same building/fence obstacles the player avoids.
 */
function planHarvesterPath(from: Vec2, to: Vec2, state: GameState): Vec2[] {
  // The harvester is a field machine: it must reach the clump itself (wheat
  // rows are off the dirt network), so route on the full walkable grid rather
  // than snapping to the nearest dirt cell.
  return planWalkableGridPath(from, to, state);
}

/**
 * Plans a route over the whole walkable farm. The decorative cat roams the
 * grass like the player instead of sticking to the dirt strips.
 */
function planWalkablePath(from: Vec2, to: Vec2, state: GameState): Vec2[] {
  return planWalkableGridPath(from, to, state);
}

function planRoute(from: Vec2, to: Vec2, state: GameState, id: EmployeeId) {
  if (id === 'harvester') {
    return planHarvesterPath(from, to, state);
  }
  if (id === 'cat') {
    return planWalkablePath(from, to, state);
  }
  return planPath(from, to, state);
}

/** Walkable-grid route used by the idle roam legs and the cat. */
export function planWalkableRoute(
  from: Vec2,
  to: Vec2,
  state: GameState,
): Vec2[] {
  return planWalkableGridPath(from, to, state);
}

/**
 * Plans a route to `target`. Returns false when no route exists or when a
 * previous failure is still on retry cooldown; an unreachable target leaves
 * the employee unrouted and sets the cooldown so callers stop running A* every
 * tick. Only a recorded destination counts as an arrival in `hasReached`.
 */
export function setDestination(
  employee: EmployeeState,
  target: Vec2,
  state: GameState,
): boolean {
  // Already at the destination: no detour. The dirt grid snaps to cell
  // centers, so planning from a point onto itself can yield a tiny loop that
  // makes an idle employee step away and back every frame.
  if (
    Math.hypot(employee.x - target.x, employee.z - target.z) <=
    simulationConfig.employees.arriveDistance
  ) {
    employee.path = [];
    employee.destination = { x: target.x, z: target.z };
    employee.routeRetryTimer = 0;
    return true;
  }
  if (employee.routeRetryTimer > 0) {
    employee.path = [];
    employee.destination = null;
    return false;
  }
  // A work route replaces any idle roam leg.
  employee.roaming = false;
  employee.wandering = false;
  const planned = planRoute(
    { x: employee.x, z: employee.z },
    target,
    state,
    employee.id,
  );
  employee.path = planned;
  employee.destination =
    planned.length > 0 ? { x: target.x, z: target.z } : null;
  if (planned.length === 0) {
    employee.routeRetryTimer = simulationConfig.employees.routeRetrySeconds;
    return false;
  }
  employee.routeRetryTimer = 0;
  employee.stuckTimer = 0;
  employee.stuckX = employee.x;
  employee.stuckZ = employee.z;
  return true;
}

export type ApproachStatus = 'arrived' | 'moving' | 'blocked';

/**
 * Advances an employee toward `target` along the planned route. Plans a route
 * when the target changed, respects the unreachable-target retry cooldown,
 * and reports `blocked` when no route is currently available.
 */
export function approachPoint(
  state: GameState,
  employee: EmployeeState,
  target: Vec2,
  dt: number,
): ApproachStatus {
  const tolerance = simulationConfig.employees.arriveDistance;
  if (hasReached(employee, target, tolerance)) {
    return 'arrived';
  }
  if (!isHeadingTo(employee, target)) {
    if (employee.routeRetryTimer > 0) {
      return 'blocked';
    }
    if (!setDestination(employee, target, state)) {
      return 'blocked';
    }
  }
  if (employee.path.length === 0) {
    return hasReached(employee, target, tolerance) ? 'arrived' : 'blocked';
  }
  moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
  return 'moving';
}

export function setEmployeeGoal(
  employee: EmployeeState,
  goal: EmployeeGoal,
): void {
  employee.goal = transitionEmployeeGoal(employee.id, employee.goal, goal);
  if (employee.goal !== 'idle') {
    // Real work takes over: cancel any idle roam leg in progress.
    employee.roaming = false;
    employee.wandering = false;
  }
}

export function idle(employee: EmployeeState): void {
  // Idle crew pause and then slowly roam the walkable farm (`stepIdleWander`).
  // A role that checks for work every tick calls this repeatedly: keep the
  // active roam loop (pause timer or walk leg) untouched. Entering idle from a
  // work goal drops the work route and starts a fresh pause.
  const alreadyRoaming = employee.goal === 'idle' && employee.roaming;
  setEmployeeGoal(employee, 'idle');
  if (alreadyRoaming) {
    return;
  }
  employee.path = [];
  employee.destination = null;
  employee.stuckTimer = 0;
  employee.wandering = false;
  employee.roaming = true;
  employee.timer = simulationConfig.employees.actionPauseSeconds;
}

/** True when the employee is free to roam (idle with the roam loop armed). */
function canRoam(employee: EmployeeState): boolean {
  return employee.goal === 'idle' && employee.roaming;
}

/** Random walkable farm point, inset from the fence, at least minDistance away. */
function randomWanderGoal(state: GameState, employee: EmployeeState): Vec2 {
  const { goalMargin, minDistance } = simulationConfig.idleWander;
  const spanX = FARM_BOUNDS.maxX - FARM_BOUNDS.minX - 2 * goalMargin;
  const spanZ = FARM_BOUNDS.maxZ - FARM_BOUNDS.minZ - 2 * goalMargin;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const point = clampWorkerToFarmBounds({
      x: FARM_BOUNDS.minX + goalMargin + nextRandomValue(state) * spanX,
      z: FARM_BOUNDS.minZ + goalMargin + nextRandomValue(state) * spanZ,
    });
    if (Math.hypot(point.x - employee.x, point.z - employee.z) >= minDistance) {
      return point;
    }
  }
  return clampWorkerToFarmBounds({
    x: FARM_BOUNDS.minX + goalMargin + nextRandomValue(state) * spanX,
    z: FARM_BOUNDS.minZ + goalMargin + nextRandomValue(state) * spanZ,
  });
}

function startIdleWander(state: GameState, employee: EmployeeState): void {
  for (
    let attempt = 0;
    attempt < simulationConfig.idleWander.goalAttempts;
    attempt += 1
  ) {
    const goal = randomWanderGoal(state, employee);
    const path = planWalkableRoute(
      { x: employee.x, z: employee.z },
      goal,
      state,
    );
    if (path.length > 0) {
      employee.path = path;
      employee.destination = goal;
      employee.wandering = true;
      employee.stuckTimer = 0;
      employee.stuckX = employee.x;
      employee.stuckZ = employee.z;
      return;
    }
  }
  // Fully blocked farm: wait before trying again.
  employee.timer = simulationConfig.idleWander.pauseSecondsMax;
}

/**
 * Idle roam loop: pause, walk slowly to a random reachable point, pause again.
 * Any role step that starts real work runs first and takes over the path, so
 * wandering only continues while the employee has nothing to do.
 */
export function stepIdleWander(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  if (!canRoam(employee)) {
    if (employee.goal !== 'idle') {
      employee.wandering = false;
    }
    return;
  }
  if (employee.wandering) {
    if (employee.path.length === 0) {
      employee.wandering = false;
      employee.destination = null;
      employee.timer = nextRandomBetween(
        state,
        simulationConfig.idleWander.pauseSecondsMin,
        simulationConfig.idleWander.pauseSecondsMax,
      );
      return;
    }
    moveAlongPath(
      employee,
      employeeSpeed(state, employee.id) *
        simulationConfig.idleWander.walkSpeedMultiplier,
      dt,
    );
    if (employee.path.length === 0) {
      employee.wandering = false;
      employee.destination = null;
      employee.timer = nextRandomBetween(
        state,
        simulationConfig.idleWander.pauseSecondsMin,
        simulationConfig.idleWander.pauseSecondsMax,
      );
    }
    return;
  }
  if (employee.timer > 0) {
    employee.timer = Math.max(0, employee.timer - dt);
    return;
  }
  startIdleWander(state, employee);
}

export function isHeadingTo(employee: EmployeeState, target: Vec2): boolean {
  if (
    employee.destination !== null &&
    Math.hypot(
      employee.destination.x - target.x,
      employee.destination.z - target.z,
    ) < simulationConfig.employees.waypointEpsilon
  ) {
    return true;
  }
  const waypoint = employee.path[employee.path.length - 1];
  return (
    waypoint !== undefined &&
    Math.hypot(waypoint.x - target.x, waypoint.z - target.z) <
      simulationConfig.employees.waypointEpsilon
  );
}

/**
 * Drops a route whose owner stopped making progress (e.g. a building bought or
 * the truck parked across the waypoint). Returns true when the route was
 * dropped so the caller can re-plan instead of sliding along a dead path.
 */
export function dropStalledRoute(employee: EmployeeState, dt: number): boolean {
  if (employee.path.length === 0) {
    employee.stuckTimer = 0;
    return false;
  }
  const moved =
    Math.hypot(employee.x - employee.stuckX, employee.z - employee.stuckZ) >
    1e-3;
  if (moved) {
    employee.stuckX = employee.x;
    employee.stuckZ = employee.z;
    employee.stuckTimer = 0;
    return false;
  }
  employee.stuckTimer += dt;
  if (employee.stuckTimer < simulationConfig.employees.stuckSeconds) {
    return false;
  }
  employee.path = [];
  employee.destination = null;
  employee.stuckTimer = 0;
  return true;
}

/** Anything that walks a waypoint list with a facing direction. */
export interface PathWalker {
  x: number;
  z: number;
  facing: number;
  path: Vec2[];
}

export function moveAlongPath(employee: PathWalker, speed: number, dt: number) {
  let remaining = speed * dt;
  let safety = 0;
  while (
    remaining > 0 &&
    employee.path.length > 0 &&
    safety < simulationConfig.employees.maxPathSteps
  ) {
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

export function hasArrived(employee: EmployeeState): boolean {
  return employee.path.length === 0;
}

/**
 * True once the employee finished walking its route to `target`, or when it
 * already stands within `tolerance`. Service points that sit beside the dirt
 * snap to the nearest dirt cell, so a finished route counts as reached even
 * when the last reachable dirt cell is a little short of the exact point.
 */
export function hasReached(
  employee: EmployeeState,
  target: Vec2,
  tolerance = simulationConfig.employees.arriveDistance,
): boolean {
  if (employee.path.length > 0) {
    return false;
  }
  if (Math.hypot(employee.x - target.x, employee.z - target.z) <= tolerance) {
    return true;
  }
  return (
    employee.destination !== null &&
    Math.hypot(
      employee.destination.x - target.x,
      employee.destination.z - target.z,
    ) < simulationConfig.employees.waypointEpsilon
  );
}

export function waitForPause(employee: EmployeeState, dt: number): boolean {
  if (employee.timer <= 0) {
    return true;
  }
  employee.timer = Math.max(0, employee.timer - dt);
  return employee.timer <= 0;
}

export function employeeSpace(
  state: GameState,
  employee: EmployeeState,
): number {
  const capacity = getEmployeeCarryCapacity(state.upgrades, employee.id);
  return Math.max(0, capacity - employeeCarriedTotal(employee));
}

export type EmployeeStep = (
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
) => void;
