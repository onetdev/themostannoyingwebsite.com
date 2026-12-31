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

/** Lane z for a direction: +1 drives east on the south lane, -1 west. */
export function getCarLaneZ(direction: 1 | -1): number {
  return CUSTOMER_ROAD.z + direction * CUSTOMER_ROAD.laneOffset;
}

export interface AdvanceCarOptions {
  x: number;
  direction: 1 | -1;
  speed: number;
  dt: number;
}

/** Advances a car along its lane without wrapping (no teleporting). */
export function advanceCarX({
  x,
  direction,
  speed,
  dt,
}: AdvanceCarOptions): number {
  return x + direction * speed * dt;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Car centre X where a car enters on land at the road's entry edge. */
export function getCarEntryX(direction: 1 | -1, span: RoadSpan): number {
  const inset = renderConfig.traffic.edgeInset;
  return direction > 0 ? span.minX + inset : span.maxX - inset;
}

/** Car centre X where a car is fully transparent and rerolls at the exit. */
export function getCarExitX(direction: 1 | -1, span: RoadSpan): number {
  const inset = renderConfig.traffic.edgeInset;
  return direction > 0 ? span.maxX - inset : span.minX + inset;
}

export function isCarAtExit(
  state: Pick<CarState, 'x' | 'direction'>,
  span: RoadSpan,
): boolean {
  const exitX = getCarExitX(state.direction, span);
  return state.direction > 0 ? state.x >= exitX : state.x <= exitX;
}

/**
 * Fade-in alpha near the entry edge and fade-out alpha near the exit edge, so
 * cars never appear or disappear abruptly and never overhang the island.
 */
export function getCarOpacity(
  state: Pick<CarState, 'x' | 'direction'>,
  span: RoadSpan,
): number {
  const entryX = getCarEntryX(state.direction, span);
  const exitX = getCarExitX(state.direction, span);
  const travelled = (state.x - entryX) * state.direction;
  const remaining = (exitX - state.x) * state.direction;
  return clamp01(
    Math.min(travelled, remaining) / renderConfig.traffic.edgeFadeDistance,
  );
}

export function rerollCarState(
  random = Math.random,
  span: RoadSpan = { minX: -1, maxX: 1 },
): CarState {
  const nextDirection: 1 | -1 = random() < 0.5 ? 1 : -1;
  return {
    // Enter at the entry edge opposite the travel direction, on the road.
    x: getCarEntryX(nextDirection, span),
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
