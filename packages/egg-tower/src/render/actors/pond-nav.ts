import { TILE_PLACEMENTS, tileRectToWorld } from '#/game';
import { FARM_LAYOUT } from '#/game/layout/positions';
import {
  buildNavWorld,
  isNavPointSafe,
  type NavObstacleRect,
  type NavPoint,
  type NavRect,
  type NavWorld,
  seededUnit,
} from '#/game/nav/subgrid';

/** Physical body radius used when keeping the duck off the bank and pier. */
export const DUCK_BODY_RADIUS = 0.26;
/** Inset from the pond's elliptical water edge so the duck never clips the rim. */
export const POND_EDGE_MARGIN = 0.42;
const POND_GRID_STEP = 0.22;
const POND_NAV_CLEARANCE = 0.36;

function pondRect(): NavRect {
  const { pond } = FARM_LAYOUT;
  return {
    minX: pond.minX,
    maxX: pond.maxX,
    minZ: pond.minZ,
    maxZ: pond.maxZ,
  };
}

/**
 * The visible water is an ellipse inscribed in the pond tile rect (the water
 * mesh is a scaled sphere), so the nav domain is tested against the inset
 * ellipse instead of the rectangular collider.
 */
export function isPointInPondWater(point: NavPoint): boolean {
  const { pond } = FARM_LAYOUT;
  const rx = Math.max(0.3, pond.width / 2 - POND_EDGE_MARGIN);
  const rz = Math.max(0.3, pond.depth / 2 - POND_EDGE_MARGIN);
  const dx = (point.x - pond.x) / rx;
  const dz = (point.z - pond.z) / rz;
  return dx * dx + dz * dz <= 1;
}

function pondObstacles(pierBuilt: boolean): readonly NavObstacleRect[] {
  if (!pierBuilt) {
    return [];
  }
  const pier = tileRectToWorld(TILE_PLACEMENTS.pier);
  return [{ id: 'pier', ...pier }];
}

const pondNavCache = new Map<string, NavWorld>();

/** Returns the cached water navigation world for the current pier state. */
export function getPondNavWorld(pierBuilt: boolean): NavWorld {
  const key = pierBuilt ? 'pier' : 'open';
  const cached = pondNavCache.get(key);
  if (cached) {
    return cached;
  }
  const world = buildNavWorld({
    bounds: pondRect(),
    obstacles: pondObstacles(pierBuilt),
    gridStep: POND_GRID_STEP,
    margin: 0,
    clearance: POND_NAV_CLEARANCE,
    bodyRadius: DUCK_BODY_RADIUS,
    domain: isPointInPondWater,
  });
  pondNavCache.set(key, world);
  return world;
}

const CRUMB_MAX_ATTEMPTS = 10;

/**
 * Picks deterministic crumb landing points in open water east of the feed
 * origin, always clear of the pier deck so the splash is visible.
 */
export function pickCrumbTargets(
  origin: NavPoint,
  count: number,
  seed: number,
): NavPoint[] {
  const world = getPondNavWorld(true);
  const targets: NavPoint[] = [];
  const total = Math.max(0, Math.floor(count));
  for (let index = 0; index < total; index += 1) {
    let chosen: NavPoint = {
      x: origin.x + 1.2,
      z: origin.z + (seededUnit(seed, index * 7 + 9) - 0.5) * 1.4,
    };
    for (let attempt = 0; attempt < CRUMB_MAX_ATTEMPTS; attempt += 1) {
      const salt = index * 31 + attempt * 5;
      const x = origin.x + 0.95 + seededUnit(seed, salt + 1) * 2.3;
      const z = origin.z + (seededUnit(seed, salt + 2) - 0.5) * 2.2;
      const candidate = { x, z };
      if (isNavPointSafe(world, x, z)) {
        chosen = candidate;
        break;
      }
    }
    targets.push(chosen);
  }
  return targets;
}
