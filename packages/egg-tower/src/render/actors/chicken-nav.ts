import { COOP_HOUSE_LOCAL_BOX } from '#/game/layout/positions';
import {
  type BuildNavWorldOptions,
  buildNavWorld,
  findNavRoute,
  isPointInObstacles as isNavPointInObstacles,
  isNavPointSafe,
  isNavSegmentSafe,
  type NavGrid,
  type NavObstacleRect,
  type NavPoint,
  type NavRect,
  type NavWorld,
  nearestFreeCell,
  normalizeRect,
  pickFreeSpawn,
  planNavRoute,
  seededUnit,
  snapToFreeCell,
} from '#/game/nav/subgrid';
import type { ChickenRoamBounds, ChickenWaypoint } from './chicken-wander';

export type ChickenObstacleRect = NavObstacleRect;
export type ChickenNavGrid = NavGrid;
export type ChickenNavWorld = NavWorld;
export type ChickenSpawn = NavPoint;
export const isPointInObstacles = isNavPointInObstacles;

/**
 * Coop yard obstacle layout as fractions of the roaming bounds.
 *
 * Coordinates are relative to the yard bounds passed in by `sync.ts`:
 * `u` runs west → east (`minX` → `maxX`), `v` runs north/back → south/front
 * (`minZ` → `maxZ`). The ramp projects from the house hatch, nest boxes sit on
 * its east side, and the water trough sits toward the front-west corner. The
 * hen house itself is taken from the shared `COOP_HOUSE_LOCAL_BOX` so chicken
 * avoidance matches player collision exactly. The fence itself is handled by
 * the inward fence margin, and every obstacle is expanded by the chicken body
 * radius when route-finding and moving.
 */
export const CHICKEN_YARD_OBSTACLE_LAYOUT = {
  ramp: { minU: 0.08, maxU: 0.2, minV: 0.536, maxV: 0.72 },
  nestBoxes: { minU: 0.31, maxU: 0.3947, minV: 0.08, maxV: 0.42 },
  trough: { minU: 0.84, maxU: 0.96, minV: 0.65, maxV: 0.82 },
} as const;

/** Distance kept inside the yard fence bounds. */
export const CHICKEN_FENCE_MARGIN = 0.16;
/** Physical body radius used when validating movement against obstacles. */
export const CHICKEN_BODY_RADIUS = 0.12;
/** Extra clearance used while building the navigation grid. */
export const CHICKEN_NAV_CLEARANCE = 0.2;
/** Navigation grid cell size in world units. */
export const CHICKEN_GRID_STEP = 0.2;
const MAX_CACHED_WORLDS = 6;

interface FractionRect {
  minU: number;
  maxU: number;
  minV: number;
  maxV: number;
}

function fractionRectToWorld(
  bounds: NavRect,
  id: string,
  rect: FractionRect,
): ChickenObstacleRect {
  const spanX = bounds.maxX - bounds.minX;
  const spanZ = bounds.maxZ - bounds.minZ;
  return {
    id,
    minX: bounds.minX + rect.minU * spanX,
    maxX: bounds.minX + rect.maxU * spanX,
    minZ: bounds.minZ + rect.minV * spanZ,
    maxZ: bounds.minZ + rect.maxV * spanZ,
  };
}

/** Derives the solid coop yard obstacle footprints from the roam bounds. */
export function deriveCoopYardObstacles(
  bounds: ChickenRoamBounds,
): ChickenObstacleRect[] {
  const normalized = normalizeRect(bounds);
  if (
    normalized.maxX <= normalized.minX ||
    normalized.maxZ <= normalized.minZ
  ) {
    return [];
  }
  const layout = CHICKEN_YARD_OBSTACLE_LAYOUT;
  return [
    // Shared with player collision so chickens and the worker agree on the
    // hen-house footprint (the authored 3×3 `chickenCoop` tile).
    {
      id: 'hen-house',
      minX: COOP_HOUSE_LOCAL_BOX.minX,
      maxX: COOP_HOUSE_LOCAL_BOX.maxX,
      minZ: COOP_HOUSE_LOCAL_BOX.minZ,
      maxZ: COOP_HOUSE_LOCAL_BOX.maxZ,
    },
    fractionRectToWorld(normalized, 'ramp', layout.ramp),
    fractionRectToWorld(normalized, 'nest-boxes', layout.nestBoxes),
    fractionRectToWorld(normalized, 'trough', layout.trough),
  ];
}

function navOptions(
  bounds: NavRect,
  obstacles: readonly ChickenObstacleRect[],
  clearance: number,
): BuildNavWorldOptions {
  return {
    bounds,
    obstacles,
    gridStep: CHICKEN_GRID_STEP,
    margin: CHICKEN_FENCE_MARGIN,
    clearance,
    bodyRadius: CHICKEN_BODY_RADIUS,
  };
}

function buildNavWorldWithFallback(bounds: NavRect): ChickenNavWorld {
  const obstacles = deriveCoopYardObstacles(bounds);
  const strict = buildNavWorld(
    navOptions(bounds, obstacles, CHICKEN_NAV_CLEARANCE),
  );
  if (strict.freeCells.length > 0) {
    return strict;
  }
  const relaxed = buildNavWorld(
    navOptions(bounds, obstacles, CHICKEN_BODY_RADIUS),
  );
  if (relaxed.freeCells.length > 0) {
    return relaxed;
  }
  // Degenerate bounds/obstacles: keep one valid cell so the actor still has a
  // finite place to stand instead of producing NaN or an empty grid.
  const world = buildNavWorld(navOptions(bounds, [], CHICKEN_NAV_CLEARANCE));
  world.free[0] = 1;
  world.freeCells.push(0);
  return world;
}

const navWorldCache = new Map<string, ChickenNavWorld>();

/** Returns a cached immutable navigation world for the given yard bounds. */
export function getChickenNavWorld(bounds: ChickenRoamBounds): ChickenNavWorld {
  const normalized = normalizeRect(bounds);
  const key = `${normalized.minX}|${normalized.maxX}|${normalized.minZ}|${normalized.maxZ}`;
  const cached = navWorldCache.get(key);
  if (cached) {
    return cached;
  }
  const world = buildNavWorldWithFallback(normalized);
  if (navWorldCache.size >= MAX_CACHED_WORLDS) {
    const oldest = navWorldCache.keys().next().value;
    if (oldest !== undefined) {
      navWorldCache.delete(oldest);
    }
  }
  navWorldCache.set(key, world);
  return world;
}

/** True when the point is inside the fenced yard and clear of every obstacle. */
export function isChickenPointSafe(
  world: ChickenNavWorld,
  x: number,
  z: number,
): boolean {
  return isNavPointSafe(world, x, z);
}

/** True when an entire straight movement segment is safe to traverse. */
export function isChickenSegmentSafe(
  world: ChickenNavWorld,
  from: ChickenWaypoint,
  to: ChickenWaypoint,
): boolean {
  return isNavSegmentSafe(world, from, to);
}

/** Snaps a point to the nearest free navigation cell center. */
export function snapToChickenFreeCell(
  world: ChickenNavWorld,
  point: ChickenWaypoint,
): ChickenWaypoint {
  return snapToFreeCell(world, point);
}

/** Deterministically spreads chicken spawns across the free yard cells. */
export function pickChickenSpawn(
  world: ChickenNavWorld,
  index: number,
): ChickenSpawn {
  return pickFreeSpawn(world, index);
}

/** Deterministic [0, 1) hash helper used for seeded jitter/dwell timings. */
export function chickenSeededUnit(seed: number, salt: number): number {
  return seededUnit(seed, salt);
}

export interface ChickenRoute {
  path: ChickenWaypoint[];
  targetX: number;
  targetZ: number;
}

export interface PlanChickenRouteOptions {
  world: ChickenNavWorld;
  x: number;
  z: number;
  seed: number;
  serial: number;
  turnSeed: number;
  minTargetDistance: number;
}

/**
 * Picks a reachable target cell in the same connected yard region, routes to
 * it with grid A*, and simplifies the route with clearance-checked lines of
 * sight. Deterministic for a given seed/serial/turnSeed tuple.
 */
export function planChickenRoute(
  options: PlanChickenRouteOptions,
): ChickenRoute | null {
  const { world, x, z, seed, serial, turnSeed, minTargetDistance } = options;
  return planNavRoute(world, {
    x,
    z,
    seed,
    serial,
    turnSeed,
    minTargetDistance,
  });
}

/** Finds a simplified route between two world points inside the yard. */
export function findChickenRoute(
  world: ChickenNavWorld,
  from: ChickenWaypoint,
  to: ChickenWaypoint,
): ChickenWaypoint[] | null {
  return findNavRoute(world, from, to);
}

export type { ChickenRoamBounds };
// Kept internal-only; re-exported for callers that need cell math.
export { nearestFreeCell };
