import { simulationConfig } from '#/config';
import { clampWorkerToFarmBounds } from '#/game/derived-stats';
import { FARM_BOUNDS, getDogHousePoint } from '#/game/layout/positions';
import { nextRandomBetween, nextRandomValue } from '#/game/rng';
import type { DogGoal, DogState, GameState, Vec2 } from '#/game/types';
import { moveAlongPath, planWalkableRoute } from './employees/movement';

/**
 * The farm dog.
 *
 * Bought once the dog house is built. It roams the whole walkable farm (grass
 * included) with the same mood loop as the cat: walk to a random reachable
 * spot, sit there for a while, and now and then sprint. Its position also
 * feeds two passive effects: the cat flees from it and weasels avoid a coop the
 * dog is standing near at night. It never touches goods, wages or stats.
 *
 * Randomness comes from the persisted `state.rngState`, so replaying the same
 * inputs produces the same route.
 */

export function createDogState(): DogState {
  const home = getDogHousePoint();
  return {
    x: home.x,
    z: home.z,
    facing: 0,
    goal: 'dog-sit',
    destination: null,
    path: [],
    timer: 0,
  };
}

/** True while the dog has been bought and lives on the farm. */
export function isDogActive(state: Pick<GameState, 'buildings'>): boolean {
  return state.buildings.dogBought;
}

/** Current dog stride for its goal: a slow walk or a trot. */
export function dogSpeed(dog: Pick<DogState, 'goal'>): number {
  const base = simulationConfig.employees.baseSpeed;
  return dog.goal === 'dog-run'
    ? base * simulationConfig.dog.runSpeedMultiplier
    : base * simulationConfig.dog.walkSpeedMultiplier;
}

/** Random walkable farm point, inset from the fence. */
function randomDogGoal(state: GameState): Vec2 {
  const spanX =
    FARM_BOUNDS.maxX - FARM_BOUNDS.minX - 2 * simulationConfig.dog.goalMargin;
  const spanZ =
    FARM_BOUNDS.maxZ - FARM_BOUNDS.minZ - 2 * simulationConfig.dog.goalMargin;
  return clampWorkerToFarmBounds({
    x:
      FARM_BOUNDS.minX +
      simulationConfig.dog.goalMargin +
      nextRandomValue(state) * spanX,
    z:
      FARM_BOUNDS.minZ +
      simulationConfig.dog.goalMargin +
      nextRandomValue(state) * spanZ,
  });
}

function routeDogToRandomGoal(state: GameState, dog: DogState): boolean {
  for (
    let attempt = 0;
    attempt < simulationConfig.dog.goalAttempts;
    attempt += 1
  ) {
    const goal = randomDogGoal(state);
    const path = planWalkableRoute({ x: dog.x, z: dog.z }, goal, state);
    if (path.length > 0) {
      dog.path = path;
      dog.destination = goal;
      return true;
    }
  }
  return false;
}

function restDog(
  state: GameState,
  dog: DogState,
  goal: DogGoal = 'dog-sit',
): void {
  dog.goal = goal;
  dog.path = [];
  dog.destination = null;
  dog.timer = nextRandomBetween(
    state,
    simulationConfig.dog.sitSecondsMin,
    simulationConfig.dog.sitSecondsMax,
  );
}

function startDogWander(state: GameState, dog: DogState): void {
  const runs = nextRandomValue(state) < simulationConfig.dog.runChance;
  dog.goal = runs ? 'dog-run' : 'dog-walk';
  dog.timer = 0;
  if (!routeDogToRandomGoal(state, dog)) {
    // Fully blocked farm: rest at the dog house and try again after a pause.
    restDog(state, dog);
  }
}

function stepDogMoving(state: GameState, dog: DogState, dt: number): void {
  moveAlongPath(dog, dogSpeed(dog), dt);
  if (dog.path.length === 0) {
    restDog(state, dog);
  }
}

function stepDogSitting(state: GameState, dog: DogState, dt: number): void {
  if (dog.timer > 0) {
    dog.timer = Math.max(0, dog.timer - dt);
    return;
  }
  startDogWander(state, dog);
}

/** Advances the dog when it has been bought; unpurchased dogs stay parked. */
export function updateDog(state: GameState, dt: number): void {
  const dog = state.dog;
  if (!isDogActive(state)) {
    return;
  }
  switch (dog.goal) {
    case 'dog-walk':
    case 'dog-run':
      stepDogMoving(state, dog, dt);
      return;
    case 'dog-sit':
      stepDogSitting(state, dog, dt);
      return;
    default:
      startDogWander(state, dog);
  }
}
