import { simulationConfig } from '#/config';
import { clampWorkerToFarmBounds, distanceBetween } from '#/game/derived-stats';
import { FARM_BOUNDS } from '#/game/layout/positions';
import { nextRandomValue } from '#/game/rng';
import { isDogActive } from '#/game/sim/dog';
import {
  employeeSpeed,
  hasReached,
  idle,
  moveAlongPath,
  planWalkableRoute,
  setDestination,
  setEmployeeGoal,
} from '#/game/sim/employees/movement';
import type { EmployeeState, GameState, Vec2 } from '#/game/types';

/**
 * Decorative cat.
 *
 * It roams the whole walkable farm (grass included, like the player) instead of
 * the dirt-only employee network, and follows a simple mood loop: walk to a
 * random reachable spot, sit there for a while, and now and then sprint. Once
 * the farm dog is bought, a dog coming close makes the cat flee to a far-away
 * reachable point before its mood loop resumes. It never touches goods, wages
 * or stats.
 *
 * Randomness comes from the persisted `state.rngState` (`nextRandomValue`), so
 * replaying the same inputs produces the same cat route.
 */

function catSpeed(state: GameState, employee: EmployeeState): number {
  const base = employeeSpeed(state, employee.id);
  if (employee.goal === 'cat-flee') {
    return base * simulationConfig.cat.runSpeedMultiplier;
  }
  return employee.goal === 'cat-run'
    ? base * simulationConfig.cat.runSpeedMultiplier
    : base * simulationConfig.cat.walkSpeedMultiplier;
}

/** Random walkable farm point, inset from the fence. */
function randomCatGoal(state: GameState): Vec2 {
  const spanX =
    FARM_BOUNDS.maxX - FARM_BOUNDS.minX - 2 * simulationConfig.cat.goalMargin;
  const spanZ =
    FARM_BOUNDS.maxZ - FARM_BOUNDS.minZ - 2 * simulationConfig.cat.goalMargin;
  return clampWorkerToFarmBounds({
    x:
      FARM_BOUNDS.minX +
      simulationConfig.cat.goalMargin +
      nextRandomValue(state) * spanX,
    z:
      FARM_BOUNDS.minZ +
      simulationConfig.cat.goalMargin +
      nextRandomValue(state) * spanZ,
  });
}

/** Routes to a random reachable spot; false when every attempt was blocked. */
function routeToRandomGoal(state: GameState, employee: EmployeeState): boolean {
  for (
    let attempt = 0;
    attempt < simulationConfig.cat.goalAttempts;
    attempt += 1
  ) {
    setDestination(employee, randomCatGoal(state), state);
    if (employee.path.length > 0) {
      return true;
    }
  }
  return false;
}

/** Picks one leg of the loop: stroll (`cat-walk`) or sprint (`cat-run`). */
function startCatWander(state: GameState, employee: EmployeeState): void {
  const runs = nextRandomValue(state) < simulationConfig.cat.runChance;
  setEmployeeGoal(employee, runs ? 'cat-run' : 'cat-walk');
  employee.timer = 0;
  if (!routeToRandomGoal(state, employee)) {
    // Keep the cat still on a fully blocked farm instead of re-planning here.
    idle(employee);
  }
}

function catIsFleeing(employee: EmployeeState): boolean {
  return employee.goal === 'cat-flee';
}

/** Distance from the cat to the dog, or Infinity while no dog is active. */
function dogDistance(state: GameState, employee: EmployeeState): number {
  return isDogActive(state) ? distanceBetween(employee, state.dog) : Infinity;
}

/**
 * Picks a reachable spot as far from the dog as possible: tries a handful of
 * random walkable points and keeps the leg that ends farthest away.
 */
function routeCatAwayFromDog(
  state: GameState,
  employee: EmployeeState,
): boolean {
  let bestGoal: Vec2 | null = null;
  let bestPath: Vec2[] = [];
  let bestDistance = -1;
  for (
    let attempt = 0;
    attempt < simulationConfig.cat.goalAttempts;
    attempt += 1
  ) {
    const goal = randomCatGoal(state);
    const path = planWalkableRoute(
      { x: employee.x, z: employee.z },
      goal,
      state,
    );
    const distance = distanceBetween(goal, state.dog);
    if (path.length > 0 && distance > bestDistance) {
      bestGoal = goal;
      bestPath = path;
      bestDistance = distance;
    }
  }
  if (!bestGoal || bestPath.length === 0) {
    return false;
  }
  employee.path = bestPath;
  employee.destination = bestGoal;
  employee.stuckTimer = 0;
  employee.stuckX = employee.x;
  employee.stuckZ = employee.z;
  return true;
}

/** Switches the cat into its flee leg toward the farthest reachable point. */
function startCatFlee(state: GameState, employee: EmployeeState): void {
  setEmployeeGoal(employee, 'cat-flee');
  employee.fleeTimer = simulationConfig.dog.catFleeCooldownSeconds;
  if (!routeCatAwayFromDog(state, employee)) {
    // Nowhere to run: sit out the fear in place.
    setEmployeeGoal(employee, 'cat-sit');
    employee.timer = simulationConfig.cat.sitSecondsMin;
  }
}

/**
 * Dog proximity check that runs before the mood loop. The cat starts fleeing
 * inside `catFleeRadius` and keeps fleeing until it is beyond `catSafeRadius`
 * and the cooldown has elapsed, so it does not flap at the boundary.
 */
function applyDogFear(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  const fleeRadius = simulationConfig.dog.catFleeRadius;
  const safeRadius = simulationConfig.dog.catSafeRadius;
  if (!isDogActive(state)) {
    employee.fleeTimer = 0;
    if (catIsFleeing(employee)) {
      setEmployeeGoal(employee, 'cat-sit');
    }
    return;
  }
  const distance = dogDistance(state, employee);
  if (distance <= fleeRadius) {
    employee.fleeTimer = simulationConfig.dog.catFleeCooldownSeconds;
    if (!catIsFleeing(employee)) {
      startCatFlee(state, employee);
    }
    return;
  }
  if (!catIsFleeing(employee)) {
    return;
  }
  employee.fleeTimer = Math.max(0, employee.fleeTimer - dt);
  if (distance >= safeRadius && employee.fleeTimer <= 0) {
    setEmployeeGoal(employee, 'cat-sit');
    employee.path = [];
    employee.destination = null;
    employee.timer = simulationConfig.cat.sitSecondsMin;
    return;
  }
  if (distance >= safeRadius && employee.path.length === 0) {
    startCatFlee(state, employee);
  }
}

function stepCatMoving(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  const destination = employee.destination;
  if (destination && !hasReached(employee, destination)) {
    moveAlongPath(employee, catSpeed(state, employee), dt);
    return;
  }
  // Arrived: sit for a while, then wander on.
  setEmployeeGoal(employee, 'cat-sit');
  employee.path = [];
  employee.destination = null;
  employee.timer =
    simulationConfig.cat.sitSecondsMin +
    nextRandomValue(state) *
      (simulationConfig.cat.sitSecondsMax - simulationConfig.cat.sitSecondsMin);
}

function stepCatSitting(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  if (employee.timer > 0) {
    employee.timer = Math.max(0, employee.timer - dt);
    return;
  }
  startCatWander(state, employee);
}

export function stepCat(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  applyDogFear(state, employee, dt);
  switch (employee.goal) {
    case 'cat-flee':
      stepCatMoving(state, employee, dt);
      return;
    case 'cat-walk':
    case 'cat-run':
      stepCatMoving(state, employee, dt);
      return;
    case 'cat-sit':
      stepCatSitting(state, employee, dt);
      return;
    default:
      startCatWander(state, employee);
  }
}
