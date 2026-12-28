import { EGG_TOWER_CONFIG } from '#/config';
import { CUSTOMER_ROAD } from './road-layout';

export interface CarState {
  x: number;
  direction: 1 | -1;
  speed: number;
  delay: number;
  colorIndex: number;
}

export interface RoadSpan {
  minX: number;
  maxX: number;
}

const trafficConfig = EGG_TOWER_CONFIG.render.traffic;
export const CAR_COLOR_COUNT = trafficConfig.carColorCount;
export const CAR_POOL_SIZE = trafficConfig.carPoolSize;
const MIN_SPEED = trafficConfig.minSpeed;
const MAX_SPEED = trafficConfig.maxSpeed;
const MIN_DELAY = trafficConfig.minDelay;
const MAX_DELAY = trafficConfig.maxDelay;
/**
 * Extra driving distance past each road edge before a car wraps: the road's
 * fixed width is the authored road span, so cars enter and leave just off-screen.
 */
export const CAR_EDGE_OVERSHOOT = trafficConfig.edgeOvershoot;

/** Lane z for a direction: +1 drives east on the south lane, -1 west. */
export function getCarLaneZ(direction: 1 | -1): number {
  return CUSTOMER_ROAD.z + direction * CUSTOMER_ROAD.laneOffset;
}

export interface AdvanceCarOptions {
  x: number;
  direction: 1 | -1;
  speed: number;
  dt: number;
  span: RoadSpan;
}

/** Wraps a car across the road when it leaves the visible road stretch. */
export function advanceCarX({
  x,
  direction,
  speed,
  dt,
  span,
}: AdvanceCarOptions): number {
  const next = x + direction * speed * dt;
  const overshoot = CAR_EDGE_OVERSHOOT;
  if (next > span.maxX + overshoot) {
    return span.minX - overshoot;
  }
  if (next < span.minX - overshoot) {
    return span.maxX + overshoot;
  }
  return next;
}

export function rerollCarState(
  random = Math.random,
  span: RoadSpan = { minX: -1, maxX: 1 },
): CarState {
  const nextDirection: 1 | -1 = random() < 0.5 ? 1 : -1;
  const overshoot = CAR_EDGE_OVERSHOOT;
  return {
    // Enter from the edge opposite the travel direction.
    x: nextDirection > 0 ? span.minX - overshoot : span.maxX + overshoot,
    direction: nextDirection,
    speed: MIN_SPEED + (MAX_SPEED - MIN_SPEED) * random(),
    delay: MIN_DELAY + (MAX_DELAY - MIN_DELAY) * random(),
    colorIndex: Math.floor(random() * CAR_COLOR_COUNT) % CAR_COLOR_COUNT,
  };
}
