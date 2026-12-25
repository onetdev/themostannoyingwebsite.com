import {
  finiteOr,
  isNavPointSafe,
  isNavSegmentSafe,
  type NavPoint,
  type NavWorld,
  pickFreeSpawn,
  planNavRoute,
  seededUnit,
  snapToFreeCell,
} from '../../game/nav/subgrid';
import { getPondNavWorld } from './pond-nav';

/** Cruise speed in world units per second. */
export const DUCK_CRUISE_SPEED = 0.62;
/** Forward acceleration while starting a leg. */
export const DUCK_ACCEL = 0.85;
/** Deceleration while coasting into a rest stop. */
export const DUCK_DECEL = 1.5;
const DUCK_TURN_RATE = 2.4;
const DUCK_ARRIVE_RADIUS = 0.07;
const DUCK_DWELL_MIN = 1.1;
const DUCK_DWELL_MAX = 4.4;
const DUCK_MIN_TARGET_DISTANCE = 1.1;
const DUCK_MAX_STEP_DT = 0.25;
const DUCK_FAILED_PAUSE = 0.4;

export interface DuckSwimState {
  x: number;
  z: number;
  heading: number;
  /** Current forward speed; ramps up with accel and down with decel. */
  speed: number;
  /** Seconds left in the current rest stop (0 while swimming). */
  dwell: number;
  path: NavPoint[];
  waypointIndex: number;
  seed: number;
  serial: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function seededDwell(seed: number, serial: number): number {
  const unit = seededUnit(seed, serial * 31 + 7);
  return DUCK_DWELL_MIN + unit * (DUCK_DWELL_MAX - DUCK_DWELL_MIN);
}

function approachSpeed(current: number, target: number, dt: number): number {
  if (current < target) {
    return Math.min(target, current + DUCK_ACCEL * dt);
  }
  return Math.max(target, current - DUCK_DECEL * dt);
}

/** Creates a resting duck inside the pond; the first step picks a direction. */
export function createDuckSwim(index = 0): DuckSwimState {
  const world = getPondNavWorld(false);
  const safeIndex = Number.isFinite(index) ? index : 0;
  const spawn = pickFreeSpawn(world, safeIndex + 2);
  const seed = Math.abs(Math.trunc(safeIndex)) + 1;
  return {
    x: spawn.x,
    z: spawn.z,
    heading: (seededUnit(seed, 5) * Math.PI * 2) % (Math.PI * 2),
    speed: 0,
    dwell: 0,
    path: [],
    waypointIndex: 0,
    seed,
    serial: 0,
  };
}

function sanitizeState(state: DuckSwimState, world: NavWorld): DuckSwimState {
  const base: DuckSwimState = {
    ...state,
    x: finiteOr(state.x, 0),
    z: finiteOr(state.z, 0),
    heading: normalizeAngle(finiteOr(state.heading, 0)),
    speed: Math.max(0, finiteOr(state.speed, 0)),
    dwell: Math.max(0, finiteOr(state.dwell, 0)),
    path: Array.isArray(state.path) ? state.path : [],
    waypointIndex: Math.max(0, Math.trunc(finiteOr(state.waypointIndex, 0))),
    seed: Number.isFinite(state.seed) && state.seed > 0 ? state.seed : 1,
    serial: Math.max(0, finiteOr(state.serial, 0)),
  };
  if (isNavPointSafe(world, base.x, base.z)) {
    return base;
  }
  const snapped = snapToFreeCell(world, base);
  return {
    ...base,
    x: snapped.x,
    z: snapped.z,
    speed: 0,
    dwell: 0,
    path: [],
    waypointIndex: 0,
  };
}

function planDuckRoute(
  state: DuckSwimState,
  world: NavWorld,
  turnSeed: number,
): DuckSwimState {
  const serial = state.serial + 1;
  const route = planNavRoute(world, {
    x: state.x,
    z: state.z,
    seed: state.seed,
    serial,
    turnSeed,
    minTargetDistance: DUCK_MIN_TARGET_DISTANCE,
  });
  if (!route || route.path.length === 0) {
    return {
      ...state,
      path: [],
      waypointIndex: 0,
      serial,
      dwell: DUCK_FAILED_PAUSE + seededUnit(state.seed, serial * 13 + 3) * 0.4,
    };
  }
  return { ...state, path: route.path, waypointIndex: 0, serial, dwell: 0 };
}

function coastToStop(
  state: DuckSwimState,
  dt: number,
  world: NavWorld,
): DuckSwimState {
  const speed = Math.max(0, state.speed - DUCK_DECEL * dt);
  let { x, z } = state;
  if (speed > 0.001) {
    const candidate = {
      x: state.x + Math.sin(state.heading) * speed * dt,
      z: state.z + Math.cos(state.heading) * speed * dt,
    };
    if (
      isNavPointSafe(world, candidate.x, candidate.z) &&
      isNavSegmentSafe(world, state, candidate)
    ) {
      x = candidate.x;
      z = candidate.z;
    }
  }
  return { ...state, x, z, speed };
}

function restDuck(
  state: DuckSwimState,
  dt: number,
  world: NavWorld,
): DuckSwimState {
  const coasted = coastToStop(state, dt, world);
  const dwell = Math.max(0, coasted.dwell - dt);
  if (dwell > 0) {
    return { ...coasted, dwell };
  }
  if (coasted.speed > 0.01) {
    return { ...coasted, dwell: 0 };
  }
  return {
    ...coasted,
    speed: 0,
    dwell: 0,
    path: [],
    waypointIndex: 0,
  };
}

function arriveAtWaypoint(
  state: DuckSwimState,
  waypointIndex: number,
): DuckSwimState {
  if (waypointIndex >= state.path.length) {
    // Reached the target: cut the engine, glide to a stop and rest a while
    // before picking a new direction.
    return {
      ...state,
      path: [],
      waypointIndex: 0,
      dwell: seededDwell(state.seed, state.serial),
    };
  }
  return { ...state, waypointIndex };
}

function cruiseDuck(
  state: DuckSwimState,
  dt: number,
  world: NavWorld,
): DuckSwimState {
  const target = state.path[state.waypointIndex];
  if (!target) {
    return {
      ...state,
      path: [],
      waypointIndex: 0,
      dwell: seededDwell(state.seed, state.serial),
    };
  }
  const dx = target.x - state.x;
  const dz = target.z - state.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= DUCK_ARRIVE_RADIUS) {
    return arriveAtWaypoint(state, state.waypointIndex + 1);
  }
  const desired = Math.atan2(dx, dz);
  const delta = normalizeAngle(desired - state.heading);
  const maxTurn = DUCK_TURN_RATE * dt;
  const heading = normalizeAngle(
    state.heading + clamp(delta, -maxTurn, maxTurn),
  );
  // Ease off while turning sharply; full cruise once lined up with the target.
  const alignment = Math.max(0, Math.cos(normalizeAngle(desired - heading)));
  const targetSpeed = DUCK_CRUISE_SPEED * (0.35 + 0.65 * alignment);
  const speed = approachSpeed(state.speed, targetSpeed, dt);
  const travel = speed * dt;
  const candidate = {
    x: state.x + Math.sin(heading) * travel,
    z: state.z + Math.cos(heading) * travel,
  };
  if (
    !isNavPointSafe(world, candidate.x, candidate.z) ||
    !isNavSegmentSafe(world, state, candidate)
  ) {
    // The cached route is stale (e.g. the pier was just built): stop here and
    // replan from the current safe position on the next step.
    return {
      ...state,
      heading,
      speed: 0,
      path: [],
      waypointIndex: 0,
      dwell: 0,
    };
  }
  return { ...state, heading, speed, x: candidate.x, z: candidate.z };
}

/**
 * Advances the pond duck: swims its route with acceleration and deceleration,
 * comes to a rest stop at the destination, then plans a fresh direction.
 */
export function stepDuckSwim(
  state: DuckSwimState,
  dt: number,
  pierBuilt: boolean,
  turnSeed: number,
): DuckSwimState {
  const world = getPondNavWorld(pierBuilt);
  const safeDt = Number.isFinite(dt) ? clamp(dt, 0, DUCK_MAX_STEP_DT) : 0;
  const elapsedSeed = Number.isFinite(turnSeed) ? turnSeed : 0;
  let next = sanitizeState(state, world);
  if (safeDt <= 0) {
    return next;
  }
  if (next.dwell > 0) {
    next = restDuck(next, safeDt, world);
    if (next.dwell > 0 || next.speed > 0) {
      return next;
    }
  }
  if (next.path.length === 0) {
    next = planDuckRoute(next, world, elapsedSeed);
    if (next.path.length === 0) {
      return next;
    }
  }
  return cruiseDuck(next, safeDt, world);
}
