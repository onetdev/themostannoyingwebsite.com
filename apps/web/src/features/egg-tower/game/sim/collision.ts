import {
  BAKERY_COLLIDER,
  BARN_COLLIDER,
  COOP_HOUSE_LOCAL_BOX,
  type ColliderBox,
  clampWorkerToFarmBounds,
  DATA_CENTER_COLLIDER,
  POND_COLLIDER,
  SILO_COLLIDER,
  STAND_COLLIDER,
  TRASH_COLLIDER,
  TRUCK_BOX_DEPTH,
  TRUCK_BOX_WIDTH,
} from '../config';
import {
  CATTLE_YARD_FENCE_RUNS,
  CHICKEN_YARD_FENCE_RUNS,
} from '../layout/fences';
import { type TileWorldRect, tileRectToWorld } from '../layout/grid';
import type {
  BuildingsState,
  CoopState,
  GameState,
  PickupTruckState,
  Vec2,
} from '../types';

export type { ColliderBox } from '../config';

export interface RectObstacle extends ColliderBox {
  id: string;
}

export const WORKER_RADIUS = 0.35;

type CoopFootprintSource =
  | Pick<CoopState, 'x' | 'z' | 'unlocked'>
  | { x: number; z: number; unlocked?: boolean };

function obstacleFromCollider(id: string, box: ColliderBox): RectObstacle {
  return {
    id,
    minX: box.minX,
    maxX: box.maxX,
    minZ: box.minZ,
    maxZ: box.maxZ,
  };
}

/** Exact 3×3 hen-house footprint relative to the coop's yard center. */
function getCoopHouseCollider(coop: { x: number; z: number }): ColliderBox {
  return {
    minX: coop.x + COOP_HOUSE_LOCAL_BOX.minX,
    maxX: coop.x + COOP_HOUSE_LOCAL_BOX.maxX,
    minZ: coop.z + COOP_HOUSE_LOCAL_BOX.minZ,
    maxZ: coop.z + COOP_HOUSE_LOCAL_BOX.maxZ,
  };
}

function rectsOverlap(a: TileWorldRect, b: TileWorldRect): boolean {
  return (
    a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ
  );
}

function addFenceObstacles(
  obstacles: RectObstacle[],
  prefix: string,
  runs: readonly { tx: number; tz: number; tw: number; td: number }[],
  skipOverlaps: TileWorldRect[] = [],
): void {
  runs.forEach((run, index) => {
    const box = tileRectToWorld(run);
    if (skipOverlaps.some((other) => rectsOverlap(box, other))) {
      return;
    }
    obstacles.push({
      id: `${prefix}-${index}`,
      ...box,
    });
  });
}

/**
 * Solid 2×3 pickup-truck footprint whenever the truck is on the farm (arriving,
 * parked, loading or leaving). The box follows the truck's exact world position
 * instead of snapping to the tile grid, so it blocks the lane while moving in
 * and out of the gate too.
 */
export function getTruckObstacle(
  truck: Pick<PickupTruckState, 'phase' | 'x' | 'z'>,
): RectObstacle | null {
  if (truck.phase === 'away') {
    return null;
  }
  const halfWidth = TRUCK_BOX_WIDTH / 2;
  const halfDepth = TRUCK_BOX_DEPTH / 2;
  return {
    id: 'truck',
    minX: truck.x - halfWidth,
    maxX: truck.x + halfWidth,
    minZ: truck.z - halfDepth,
    maxZ: truck.z + halfDepth,
  };
}

/**
 * Axis-aligned exact `ColliderBox` footprints of the farm structures that block
 * movement. Unpurchased plots (barn, bakery, dairy) are flat ground markers and
 * do not block; the harvester employee is never an obstacle.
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
    const house = getCoopHouseCollider(coop);
    obstacles.push({
      id: `coop-${coop.x}-${coop.z}`,
      ...house,
    });
    addFenceObstacles(obstacles, 'chicken-fence', CHICKEN_YARD_FENCE_RUNS, [
      house,
    ]);
  }

  // The barn footprint only blocks movement once the barn is actually built;
  // the unpurchased plot is just a flat ground pad.
  if (buildings?.barnBuilt) {
    obstacles.push(obstacleFromCollider('kitchen', BARN_COLLIDER));
  }

  if (buildings?.silo.built) {
    obstacles.push(obstacleFromCollider('silo', SILO_COLLIDER));
  }

  if (buildings?.dairy.built) {
    addFenceObstacles(obstacles, 'cattle-fence', CATTLE_YARD_FENCE_RUNS);
  }

  if (buildings?.bakery) {
    obstacles.push(obstacleFromCollider('bakery', BAKERY_COLLIDER));
  }

  // The single sales stand is always present on the farm and blocks movement.
  obstacles.push(obstacleFromCollider('stand', STAND_COLLIDER));

  if (dataCenterLevel > 0) {
    obstacles.push(obstacleFromCollider('data-center', DATA_CENTER_COLLIDER));
  }

  obstacles.push(obstacleFromCollider('trash', TRASH_COLLIDER));
  obstacles.push(obstacleFromCollider('pond', POND_COLLIDER));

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

  // Prefer the west/north edge on a near-tie so float rounding never flips
  // which side of an exactly centered footprint pushes the worker out.
  const tieEpsilon = 1e-9;
  if (penetrationLeft <= smallest + tieEpsilon) {
    return { x: minX, z: point.z };
  }
  if (penetrationRight <= smallest + tieEpsilon) {
    return { x: maxX, z: point.z };
  }
  if (penetrationTop <= smallest + tieEpsilon) {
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
