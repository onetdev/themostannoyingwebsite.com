import { CUSTOMER_ROAD } from './road-layout';

export interface CarState {
  x: number;
  direction: 1 | -1;
  speed: number;
  delay: number;
  colorIndex: number;
}

export const CAR_COLOR_COUNT = 5;
export const CAR_POOL_SIZE = 4;
const MIN_SPEED = 2.4;
const MAX_SPEED = 4.4;
const MIN_DELAY = 0.6;
const MAX_DELAY = 3.5;

/** Lane z for a direction: +1 drives east on the south lane, -1 west. */
export function getCarLaneZ(direction: 1 | -1): number {
  return CUSTOMER_ROAD.z + direction * CUSTOMER_ROAD.laneOffset;
}

/** Wraps a car across the road when it leaves the visible road stretch. */
export function advanceCarX(
  x: number,
  direction: 1 | -1,
  speed: number,
  dt: number,
): number {
  const next = x + direction * speed * dt;
  const limit = CUSTOMER_ROAD.carSpawnX;
  if (next > limit) {
    return -limit;
  }
  if (next < -limit) {
    return limit;
  }
  return next;
}

export function rerollCarState(random = Math.random): CarState {
  const nextDirection: 1 | -1 = random() < 0.5 ? 1 : -1;
  return {
    // Enter from the edge opposite the travel direction.
    x: -nextDirection * CUSTOMER_ROAD.carSpawnX,
    direction: nextDirection,
    speed: MIN_SPEED + (MAX_SPEED - MIN_SPEED) * random(),
    delay: MIN_DELAY + (MAX_DELAY - MIN_DELAY) * random(),
    colorIndex: Math.floor(random() * CAR_COLOR_COUNT) % CAR_COLOR_COUNT,
  };
}
