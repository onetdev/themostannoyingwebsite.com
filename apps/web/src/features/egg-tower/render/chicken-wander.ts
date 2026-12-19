import type { Vec2 } from '../game';

export interface ChickenWanderState {
  x: number;
  z: number;
  heading: number;
  turnTimer: number;
  speed: number;
}

export interface ChickenRoamBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const TURN_RATE = 2.6;
const MIN_TURN_TIMER = 1.2;
const MAX_TURN_TIMER = 3.2;
const EDGE_MARGIN = 0.16;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createChickenWander(
  index: number,
  bounds: ChickenRoamBounds,
): ChickenWanderState {
  // Deterministic spread across the yard, each facing a different way.
  const spanX = bounds.maxX - bounds.minX;
  const spanZ = bounds.maxZ - bounds.minZ;
  const seed = (index + 1) * 0.618;
  const x = bounds.minX + ((seed * 7.31) % 1) * spanX;
  const z = bounds.minZ + ((seed * 3.17) % 1) * spanZ;
  return {
    x,
    z,
    heading: (seed * Math.PI * 2) % (Math.PI * 2),
    turnTimer: MIN_TURN_TIMER + ((index * 0.37) % 1) * 1.4,
    speed: 0.42 + ((index * 0.23) % 1) * 0.3,
  };
}

/**
 * Advances a chicken walking forward along its heading. At the yard edge it
 * turns smoothly toward the interior instead of sliding sideways, so the
 * model always faces where it is moving.
 */
export function stepChickenWander(
  state: ChickenWanderState,
  dt: number,
  bounds: ChickenRoamBounds,
  turnSeed: number,
): ChickenWanderState {
  let heading = state.heading;
  let turnTimer = state.turnTimer - dt;

  const nearMinX = state.x <= bounds.minX + EDGE_MARGIN;
  const nearMaxX = state.x >= bounds.maxX - EDGE_MARGIN;
  const nearMinZ = state.z <= bounds.minZ + EDGE_MARGIN;
  const nearMaxZ = state.z >= bounds.maxZ - EDGE_MARGIN;
  const atEdge = nearMinX || nearMaxX || nearMinZ || nearMaxZ;

  if (atEdge || turnTimer <= 0) {
    const inwardTarget = Math.atan2(
      (bounds.minX + bounds.maxX) / 2 - state.x,
      (bounds.minZ + bounds.maxZ) / 2 - state.z,
    );
    const turnDelta = normalizeAngle(
      (atEdge ? inwardTarget : state.heading + Math.sin(turnSeed) * 1.6) -
        state.heading,
    );
    const maxTurn = TURN_RATE * dt;
    heading = normalizeAngle(
      state.heading + clamp(turnDelta, -maxTurn, maxTurn),
    );
    if (atEdge) {
      turnTimer = Math.min(turnTimer, 0.4);
    } else {
      turnTimer =
        MIN_TURN_TIMER +
        Math.abs(Math.sin(turnSeed * 2.1)) * (MAX_TURN_TIMER - MIN_TURN_TIMER);
    }
  }

  let x = state.x + Math.sin(heading) * state.speed * dt;
  let z = state.z + Math.cos(heading) * state.speed * dt;
  // Hard clamp so a turn near the fence never walks out of the yard.
  x = clamp(x, bounds.minX, bounds.maxX);
  z = clamp(z, bounds.minZ, bounds.maxZ);

  return { ...state, x, z, heading, turnTimer };
}

/** Chicken forward vector used for the model rotation (OGL +Z forward). */
export function chickenFacing(heading: number): number {
  return heading;
}

export function getChickenPosition(state: ChickenWanderState): Vec2 {
  return { x: state.x, z: state.z };
}
