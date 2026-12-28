import { renderConfig } from '#/config';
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

/**
 * Extra driving distance past each road edge before a car wraps: the road's
 * fixed width is the authored road span, so cars enter and leave just off-screen.
 */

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
  const overshoot = renderConfig.traffic.edgeOvershoot;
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
  const overshoot = renderConfig.traffic.edgeOvershoot;
  return {
    // Enter from the edge opposite the travel direction.
    x: nextDirection > 0 ? span.minX - overshoot : span.maxX + overshoot,
    direction: nextDirection,
    speed:
      renderConfig.traffic.minSpeed +
      (renderConfig.traffic.maxSpeed - renderConfig.traffic.minSpeed) *
        random(),
    delay:
      renderConfig.traffic.minDelay +
      (renderConfig.traffic.maxDelay - renderConfig.traffic.minDelay) *
        random(),
    colorIndex:
      Math.floor(random() * renderConfig.traffic.carColorCount) %
      renderConfig.traffic.carColorCount,
  };
}
