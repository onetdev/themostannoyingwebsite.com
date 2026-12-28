import { EGG_TOWER_CONFIG } from '#/config';
import { clampWorkerToFarmBounds, FARM_BOUNDS } from '#/game/config';
import { nextRandomValue } from '#/game/rng';
import {
  employeeSpeed,
  hasReached,
  idle,
  moveAlongPath,
  setDestination,
  setEmployeeGoal,
} from '#/game/sim/sim-employees';
import type { EmployeeState, GameState, Vec2 } from '#/game/types';

/**
 * Decorative cat.
 *
 * It roams the whole walkable farm (grass included, like the player) instead of
 * the dirt-only employee network, and follows a simple mood loop: walk to a
 * random reachable spot, sit there for a while, and now and then sprint. It
 * never touches goods, wages or stats.
 *
 * Randomness comes from the persisted `state.rngState` (`nextRandomValue`), so
 * replaying the same inputs produces the same cat route.
 */

const catConfig = EGG_TOWER_CONFIG.simulation;
const CAT_GOAL_ATTEMPTS = catConfig.catGoalAttempts;
const CAT_SIT_SECONDS_MIN = catConfig.catSitSecondsMin;
const CAT_SIT_SECONDS_MAX = catConfig.catSitSecondsMax;
const CAT_RUN_CHANCE = catConfig.catRunChance;
/** Small paws: the cat strolls slower than the crew but sprints faster. */
const CAT_WALK_SPEED_MULTIPLIER = catConfig.catWalkSpeedMultiplier;
const CAT_RUN_SPEED_MULTIPLIER = catConfig.catRunSpeedMultiplier;
/** Inset from the fence so the cat never rubs the rails. */
const CAT_GOAL_MARGIN = catConfig.catGoalMargin;

function catSpeed(state: GameState, employee: EmployeeState): number {
  const base = employeeSpeed(state, employee.id);
  return employee.goal === 'cat-run'
    ? base * CAT_RUN_SPEED_MULTIPLIER
    : base * CAT_WALK_SPEED_MULTIPLIER;
}

/** Random walkable farm point, inset from the fence. */
function randomCatGoal(state: GameState): Vec2 {
  const spanX = FARM_BOUNDS.maxX - FARM_BOUNDS.minX - 2 * CAT_GOAL_MARGIN;
  const spanZ = FARM_BOUNDS.maxZ - FARM_BOUNDS.minZ - 2 * CAT_GOAL_MARGIN;
  return clampWorkerToFarmBounds({
    x: FARM_BOUNDS.minX + CAT_GOAL_MARGIN + nextRandomValue(state) * spanX,
    z: FARM_BOUNDS.minZ + CAT_GOAL_MARGIN + nextRandomValue(state) * spanZ,
  });
}

/** Routes to a random reachable spot; false when every attempt was blocked. */
function routeToRandomGoal(state: GameState, employee: EmployeeState): boolean {
  for (let attempt = 0; attempt < CAT_GOAL_ATTEMPTS; attempt += 1) {
    setDestination(employee, randomCatGoal(state), state);
    if (employee.path.length > 0) {
      return true;
    }
  }
  return false;
}

/** Picks one leg of the loop: stroll (`cat-walk`) or sprint (`cat-run`). */
function startCatWander(state: GameState, employee: EmployeeState): void {
  const runs = nextRandomValue(state) < CAT_RUN_CHANCE;
  setEmployeeGoal(employee, runs ? 'cat-run' : 'cat-walk');
  employee.timer = 0;
  if (!routeToRandomGoal(state, employee)) {
    // Keep the cat still on a fully blocked farm instead of re-planning here.
    idle(employee);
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
    CAT_SIT_SECONDS_MIN +
    nextRandomValue(state) * (CAT_SIT_SECONDS_MAX - CAT_SIT_SECONDS_MIN);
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
  switch (employee.goal) {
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
