import {
  BAKERY_WORLD_BOUNDS,
  BARN_WORLD_BOUNDS,
  COOP_PLOT_HALF_DEPTH,
  COOP_PLOT_HALF_WIDTH,
  COOP_WORLD_BOUNDS,
  clampToFarmBounds,
  clampWorkerToFarmBounds,
  DAIRY_WORLD_BOUNDS,
  DATA_CENTER_WORLD_BOUNDS,
  POND_WORLD_BOUNDS,
  SILO_WORLD_BOUNDS,
  STAND_WORLD_BOUNDS,
  TRASH_WORLD_BOUNDS,
  TRUCK_LANE_WORLD_BOUNDS,
  TRUCK_PARKED_WORLD_BOUNDS,
  type WorldRect,
} from '../config';
import { TILE_SIZE } from '../layout/grid';
import type {
  BuildingsState,
  CoopState,
  GameState,
  PickupTruckState,
  Vec2,
} from '../types';

export interface RectObstacle {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const WORKER_RADIUS = 0.35;

type CoopFootprintSource =
  | Pick<CoopState, 'x' | 'z' | 'unlocked'>
  | { x: number; z: number; unlocked?: boolean };

function obstacleFromRect(id: string, rect: WorldRect): RectObstacle {
  return {
    id,
    minX: rect.minX,
    maxX: rect.maxX,
    minZ: rect.minZ,
    maxZ: rect.maxZ,
  };
}

function findCoopWorldBounds(coop: { x: number; z: number }): WorldRect {
  const match = COOP_WORLD_BOUNDS.find(
    (rect) =>
      coop.x >= rect.minX &&
      coop.x <= rect.maxX &&
      coop.z >= rect.minZ &&
      coop.z <= rect.maxZ,
  );
  if (match) {
    return match;
  }
  // Custom positions (tests, transient states) still use the same 4×4 yard.
  return {
    minX: coop.x - COOP_PLOT_HALF_WIDTH,
    maxX: coop.x + COOP_PLOT_HALF_WIDTH,
    minZ: coop.z - COOP_PLOT_HALF_DEPTH,
    maxZ: coop.z + COOP_PLOT_HALF_DEPTH,
  };
}

/**
 * Solid 2-tile-wide truck footprint along the gate lane. Parked/loading uses
 * the authored 2×3 tile parking rect; arriving/leaving quantizes the truck's
 * world position to the 3 tiles it currently covers, clipped to the walkable
 * farm bounds so it only blocks once it reaches the gate.
 */
export function getTruckObstacle(
  truck: Pick<PickupTruckState, 'phase' | 'x' | 'z'>,
): RectObstacle | null {
  if (truck.phase === 'away') {
    return null;
  }
  if (truck.phase === 'parked' || truck.phase === 'loading') {
    return obstacleFromRect('truck', TRUCK_PARKED_WORLD_BOUNDS);
  }
  const lane = TRUCK_LANE_WORLD_BOUNDS;
  const minZ = Math.max(
    lane.minZ,
    Math.floor((truck.z - 1.5) / TILE_SIZE) * TILE_SIZE,
  );
  const maxZ = Math.min(
    clampToFarmBounds({ x: 0, z: lane.maxZ }).z,
    minZ + 3 * TILE_SIZE,
  );
  if (maxZ <= minZ) {
    return null;
  }
  return {
    id: 'truck',
    minX: lane.minX,
    maxX: lane.maxX,
    minZ,
    maxZ,
  };
}

/**
 * Axis-aligned footprints of the farm buildings that block movement. Locked
 * coop plots are flat ground markers, so they do not block movement.
 */
export function getActiveObstacles(
  coops: readonly CoopFootprintSource[],
  dataCenterLevel = 0,
  buildings?: Pick<BuildingsState, 'barnBuilt' | 'silo' | 'dairy' | 'bakery'>,
  truck?: Pick<PickupTruckState, 'phase' | 'x' | 'z'>,
): RectObstacle[] {
  const obstacles: RectObstacle[] = [];

  for (const coop of coops) {
    if (coop.unlocked === false) {
      continue;
    }
    obstacles.push({
      id: `coop-${coop.x}-${coop.z}`,
      ...findCoopWorldBounds(coop),
    });
  }

  // The barn footprint only blocks movement once the barn is actually built;
  // the unpurchased plot is just a flat ground pad.
  if (buildings?.barnBuilt) {
    obstacles.push(obstacleFromRect('kitchen', BARN_WORLD_BOUNDS));
  }

  if (buildings?.silo.built) {
    obstacles.push(obstacleFromRect('silo', SILO_WORLD_BOUNDS));
  }

  if (buildings?.dairy.built) {
    obstacles.push(obstacleFromRect('dairy', DAIRY_WORLD_BOUNDS));
  }

  if (buildings?.bakery) {
    obstacles.push(obstacleFromRect('bakery', BAKERY_WORLD_BOUNDS));
  }

  // The single sales stand is always present on the farm and blocks movement.
  obstacles.push(obstacleFromRect('stand', STAND_WORLD_BOUNDS));

  if (dataCenterLevel > 0) {
    obstacles.push(obstacleFromRect('data-center', DATA_CENTER_WORLD_BOUNDS));
  }

  obstacles.push(obstacleFromRect('trash', TRASH_WORLD_BOUNDS));
  obstacles.push(obstacleFromRect('pond', POND_WORLD_BOUNDS));

  const truckObstacle = truck ? getTruckObstacle(truck) : null;
  if (truckObstacle) {
    obstacles.push(truckObstacle);
  }

  return obstacles;
}

function pushOutOfObstacle(point: Vec2, obstacle: RectObstacle): Vec2 {
  const minX = obstacle.minX - WORKER_RADIUS;
  const maxX = obstacle.maxX + WORKER_RADIUS;
  const minZ = obstacle.minZ - WORKER_RADIUS;
  const maxZ = obstacle.maxZ + WORKER_RADIUS;

  const isInside =
    point.x > minX && point.x < maxX && point.z > minZ && point.z < maxZ;
  if (!isInside) {
    return point;
  }

  const penetrationLeft = point.x - minX;
  const penetrationRight = maxX - point.x;
  const penetrationTop = point.z - minZ;
  const penetrationBottom = maxZ - point.z;
  const smallest = Math.min(
    penetrationLeft,
    penetrationRight,
    penetrationTop,
    penetrationBottom,
  );

  if (smallest === penetrationLeft) {
    return { x: minX, z: point.z };
  }
  if (smallest === penetrationRight) {
    return { x: maxX, z: point.z };
  }
  if (smallest === penetrationTop) {
    return { x: point.x, z: minZ };
  }
  return { x: point.x, z: maxZ };
}

/**
 * Pushes a point out of every building footprint and back inside farm bounds.
 * Multiple passes settle corner overlaps when two obstacles meet.
 */
export function resolveWorkerPosition(
  point: Vec2,
  obstacles: readonly RectObstacle[],
): Vec2 {
  // The worker is inset by its radius from the perimeter fence so the body
  // never overlaps the rails, then pushed out of every obstacle footprint.
  let resolved = clampWorkerToFarmBounds(point);

  for (let pass = 0; pass < 3; pass += 1) {
    let changed = false;
    for (const obstacle of obstacles) {
      const next = pushOutOfObstacle(resolved, obstacle);
      if (next.x !== resolved.x || next.z !== resolved.z) {
        resolved = clampWorkerToFarmBounds(next);
        changed = true;
      }
    }
    if (!changed) {
      break;
    }
  }

  return resolved;
}

export function resolveWorkerPositionForState(
  state: Pick<GameState, 'coops' | 'buildings'> &
    Partial<Pick<GameState, 'dataCenterLevel' | 'truck'>>,
  point: Vec2,
): Vec2 {
  return resolveWorkerPosition(
    point,
    getActiveObstacles(
      state.coops,
      state.dataCenterLevel ?? 0,
      state.buildings,
      state.truck,
    ),
  );
}
