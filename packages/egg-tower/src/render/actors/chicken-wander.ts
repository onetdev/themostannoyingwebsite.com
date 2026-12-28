import {
  CHICKEN_BODY_RADIUS,
  type ChickenNavWorld,
  chickenSeededUnit,
  getChickenNavWorld,
  isChickenPointSafe,
  isChickenSegmentSafe,
  pickChickenSpawn,
  planChickenRoute,
  snapToChickenFreeCell,
} from './chicken-nav';

export interface ChickenWaypoint {
  x: number;
  z: number;
}

export interface ChickenWanderState {
  x: number;
  z: number;
  heading: number;
  turnTimer: number;
  speed: number;
  /** Stable per-chicken seed for deterministic target/dwell selection. */
  seed: number;
  /** Monotonic route serial; keeps deterministic replans distinct. */
  serial: number;
  path: ChickenWaypoint[];
  waypointIndex: number;
  targetX: number;
  targetZ: number;
}

export interface ChickenRoamBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const TURN_RATE = 3.2;
const ALIGN_THRESHOLD = 0.22;
const ARRIVE_RADIUS = 0.05;
const MIN_DWELL = 0.35;
const MAX_DWELL = 1.45;
const MAX_STEP_DT = 0.25;
const MIN_TARGET_DISTANCE = 0.65;
const FAILED_ROUTE_PAUSE = 0.35;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function minTargetDistance(world: ChickenNavWorld): number {
  const spanX = world.walkable.maxX - world.walkable.minX;
  const spanZ = world.walkable.maxZ - world.walkable.minZ;
  return Math.min(
    MIN_TARGET_DISTANCE,
    Math.max(0.2, Math.min(spanX, spanZ) / 2),
  );
}

function seededDwell(seed: number, serial: number): number {
  const unit = chickenSeededUnit(seed, serial * 31 + 7);
  return MIN_DWELL + unit * (MAX_DWELL - MIN_DWELL);
}

function pickRoute(
  world: ChickenNavWorld,
  state: Pick<ChickenWanderState, 'x' | 'z' | 'seed' | 'serial'>,
  turnSeed: number,
): ChickenWanderState['path'] | null {
  const route = planChickenRoute({
    world,
    x: state.x,
    z: state.z,
    seed: state.seed,
    serial: state.serial,
    turnSeed,
    minTargetDistance: minTargetDistance(world),
  });
  return route ? route.path : null;
}

function applyRoute(
  state: ChickenWanderState,
  path: ChickenWaypoint[],
  serial: number,
): ChickenWanderState {
  const first = path[0];
  const last = path[path.length - 1];
  if (!first || !last) {
    return state;
  }
  const heading = normalizeAngle(
    Math.atan2(first.x - state.x, first.z - state.z),
  );
  return {
    ...state,
    heading,
    path,
    waypointIndex: 0,
    targetX: last.x,
    targetZ: last.z,
    serial,
    turnTimer: 0,
  };
}

function alwaysFreeSpawn(
  world: ChickenNavWorld,
  index: number,
): ChickenWaypoint {
  const spawn = pickChickenSpawn(world, index);
  if (isChickenPointSafe(world, spawn.x, spawn.z)) {
    return spawn;
  }
  return snapToChickenFreeCell(world, spawn);
}

export function createChickenWander(
  index: number,
  bounds: ChickenRoamBounds,
): ChickenWanderState {
  const world = getChickenNavWorld(bounds);
  const safeIndex = Number.isFinite(index) ? index : 0;
  const spawn = alwaysFreeSpawn(world, safeIndex);
  const seed = Math.abs(Math.trunc(safeIndex)) + 1;
  const base: ChickenWanderState = {
    x: spawn.x,
    z: spawn.z,
    heading: (chickenSeededUnit(seed, 5) * Math.PI * 2) % (Math.PI * 2),
    turnTimer: 0,
    speed: 0.42 + chickenSeededUnit(seed, 9) * 0.3,
    seed,
    serial: 0,
    path: [],
    waypointIndex: 0,
    targetX: spawn.x,
    targetZ: spawn.z,
  };
  const path = pickRoute(world, base, safeIndex);
  if (!path) {
    return { ...base, turnTimer: seededDwell(seed, 0) };
  }
  return applyRoute(base, path, 1);
}

function finishRoute(
  state: ChickenWanderState,
  world: ChickenNavWorld,
  elapsedSeed: number,
  dt: number,
): ChickenWanderState {
  const remaining = Math.max(0, state.turnTimer - dt);
  if (remaining > 0) {
    return { ...state, path: [], waypointIndex: 0, turnTimer: remaining };
  }
  const nextSerial = state.serial + 1;
  const next: ChickenWanderState = {
    ...state,
    path: [],
    waypointIndex: 0,
    serial: nextSerial,
    turnTimer: 0,
  };
  const path = pickRoute(world, next, elapsedSeed);
  if (!path) {
    return {
      ...next,
      turnTimer: FAILED_ROUTE_PAUSE + seededDwell(next.seed, nextSerial) * 0.1,
    };
  }
  return applyRoute(next, path, nextSerial);
}

function recoverPosition(
  state: ChickenWanderState,
  world: ChickenNavWorld,
  elapsedSeed: number,
): ChickenWanderState {
  const snapped = snapToChickenFreeCell(world, { x: state.x, z: state.z });
  const recovered: ChickenWanderState = {
    ...state,
    x: snapped.x,
    z: snapped.z,
    path: [],
    waypointIndex: 0,
    turnTimer: 0,
    serial: state.serial + 1,
  };
  const path = pickRoute(world, recovered, elapsedSeed);
  if (!path) {
    return {
      ...recovered,
      turnTimer: FAILED_ROUTE_PAUSE,
    };
  }
  return applyRoute(recovered, path, recovered.serial + 1);
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function positiveOr(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function nonNegativeOr(value: number, fallback: number): number {
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function sanitizeStateFields(state: ChickenWanderState): ChickenWanderState {
  const hasFinitePosition =
    Number.isFinite(state.x) && Number.isFinite(state.z);
  return {
    ...state,
    x: hasFinitePosition ? state.x : 0,
    z: hasFinitePosition ? state.z : 0,
    heading: normalizeAngle(finiteOr(state.heading, 0)),
    speed: positiveOr(state.speed, 0.5),
    seed: positiveOr(state.seed, 1),
    serial: nonNegativeOr(state.serial, 0),
    path: Array.isArray(state.path) ? state.path : [],
    waypointIndex: Math.max(0, Math.trunc(finiteOr(state.waypointIndex, 0))),
    targetX: finiteOr(state.targetX, 0),
    targetZ: finiteOr(state.targetZ, 0),
    turnTimer: finiteOr(state.turnTimer, 0),
  };
}

function normalizeState(
  state: ChickenWanderState,
  world: ChickenNavWorld,
): ChickenWanderState {
  const base = sanitizeStateFields(state);
  const hasFinitePosition =
    Number.isFinite(state.x) && Number.isFinite(state.z);
  if (!hasFinitePosition || !isChickenPointSafe(world, base.x, base.z)) {
    return recoverPosition(base, world, 0);
  }
  return base;
}

interface WaypointStep {
  state: ChickenWanderState;
  target: ChickenWaypoint;
}

function advanceWaypoints(state: ChickenWanderState): ChickenWanderState {
  let index = state.waypointIndex;
  const path = state.path;
  if (path.length === 0) {
    return state;
  }
  while (index < path.length) {
    const waypoint = path[index];
    if (!waypoint) {
      break;
    }
    const distance = Math.hypot(waypoint.x - state.x, waypoint.z - state.z);
    if (distance > ARRIVE_RADIUS) {
      break;
    }
    index += 1;
  }
  if (index >= path.length) {
    return {
      ...state,
      path: [],
      waypointIndex: 0,
      turnTimer: seededDwell(state.seed, state.serial),
    };
  }
  return { ...state, waypointIndex: index };
}

function moveAlongWaypoint(
  step: WaypointStep,
  world: ChickenNavWorld,
  dt: number,
): ChickenWanderState {
  // Steps in order: align heading, then walk forward within the safe segment.
  const { state, target } = step;
  const dx = target.x - state.x;
  const dz = target.z - state.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= ARRIVE_RADIUS) {
    return state;
  }
  const desired = Math.atan2(dx, dz);
  const delta = normalizeAngle(desired - state.heading);
  const maxTurn = TURN_RATE * dt;
  const heading = normalizeAngle(
    state.heading + clamp(delta, -maxTurn, maxTurn),
  );
  // Rotate in place until roughly aligned with the next waypoint so the body
  // does not arc into a stilt or the fence while turning.
  if (Math.abs(delta) > ALIGN_THRESHOLD) {
    return { ...state, heading };
  }
  const travel = Math.min(state.speed * dt, distance);
  const candidate = {
    x: state.x + Math.sin(heading) * travel,
    z: state.z + Math.cos(heading) * travel,
  };
  if (
    !isChickenPointSafe(world, candidate.x, candidate.z) ||
    !isChickenSegmentSafe(world, state, candidate)
  ) {
    // A blocked straight step means the cached route is stale or unsafe:
    // stop and replan from the current safe position instead of clipping.
    return {
      ...state,
      heading,
      path: [],
      waypointIndex: 0,
      turnTimer: 0,
    };
  }
  return { ...state, heading, x: candidate.x, z: candidate.z };
}

/**
 * Advances a chicken along its cached navigation route. Targets are picked
 * deterministically from the reachable cells of the yard grid, routes are
 * simplified with obstacle-clearance line-of-sight checks, and the body turns
 * smoothly toward each waypoint before walking to it.
 */
export function stepChickenWander(
  state: ChickenWanderState,
  dt: number,
  bounds: ChickenRoamBounds,
  turnSeed: number,
): ChickenWanderState {
  const world = getChickenNavWorld(bounds);
  const safeDt = Number.isFinite(dt) ? clamp(dt, 0, MAX_STEP_DT) : 0;
  const elapsedSeed = Number.isFinite(turnSeed) ? turnSeed : 0;
  let next = normalizeState(state, world);
  if (safeDt <= 0) {
    return next;
  }
  next = advanceWaypoints(next);

  if (next.path.length === 0) {
    next = finishRoute(next, world, elapsedSeed, safeDt);
    if (next.path.length === 0) {
      return next;
    }
  }

  const target = next.path[next.waypointIndex];
  if (!target) {
    return {
      ...next,
      path: [],
      waypointIndex: 0,
      turnTimer: 0,
    };
  }
  const moved = moveAlongWaypoint({ state: next, target }, world, safeDt);
  if (moved.path.length === 0) {
    return finishRoute(moved, world, elapsedSeed, 0);
  }
  return moved;
}

export { CHICKEN_BODY_RADIUS };
