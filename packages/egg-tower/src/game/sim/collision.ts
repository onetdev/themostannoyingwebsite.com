import { simulationConfig } from '#/config';
import { clampWorkerToFarmBounds } from '#/game/derived-stats';
import {
  CATTLE_YARD_FENCE_RUNS,
  CHICKEN_YARD_FENCE_RUNS,
} from '#/game/layout/fences';
import { type TileWorldRect, tileRectToWorld } from '#/game/layout/grid';
import {
  BAKERY_COLLIDER,
  BARN_COLLIDER,
  COOP_HOUSE_LOCAL_BOX,
  type ColliderBox,
  DATA_CENTER_COLLIDER,
  FARM_LAYOUT,
  POND_COLLIDER,
  SILO_COLLIDER,
  STAND_COLLIDER,
  TRASH_COLLIDER,
  TRUCK_BOX_DEPTH,
  TRUCK_BOX_WIDTH,
} from '#/game/layout/positions';
import { TILE_PLACEMENTS } from '#/game/layout/tile-map';
import { LAMP_POSTS } from '#/game/progression';
import type {
  BuildingsState,
  CoopState,
  GameState,
  PickupTruckState,
  Vec2,
} from '#/game/types';

export type { ColliderBox };

export interface RectObstacle extends ColliderBox {
  id: string;
}

/** Static 5×1 bush strip between the datacenter and the barn. */
const BUSHES_COLLIDER: ColliderBox = tileRectToWorld(TILE_PLACEMENTS.bushes);
/** One-level well building: its 1×1 tile blocks once built. */
const WELL_COLLIDER: ColliderBox = {
  minX: FARM_LAYOUT.well.x - 0.5,
  maxX: FARM_LAYOUT.well.x + 0.5,
  minZ: FARM_LAYOUT.well.z - 0.5,
  maxZ: FARM_LAYOUT.well.z + 0.5,
};
/** Half-size of the blocked centre of a built lamp post's 1×1 tile. */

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

/**
 * Splits a box around a rectangular hole, returning the pieces of the box the
 * hole does not cover. Used to carve the walkable pier out of the pond water.
 */
function subtractRect(
  box: TileWorldRect,
  hole: TileWorldRect,
): TileWorldRect[] {
  if (!rectsOverlap(box, hole)) {
    return [box];
  }
  const pieces: TileWorldRect[] = [];
  const holeMinX = Math.max(box.minX, hole.minX);
  const holeMaxX = Math.min(box.maxX, hole.maxX);
  const holeMinZ = Math.max(box.minZ, hole.minZ);
  const holeMaxZ = Math.min(box.maxZ, hole.maxZ);
  if (holeMinZ > box.minZ) {
    pieces.push({ ...box, maxZ: holeMinZ });
  }
  if (holeMaxZ < box.maxZ) {
    pieces.push({ ...box, minZ: holeMaxZ });
  }
  if (holeMinX > box.minX) {
    pieces.push({
      minX: box.minX,
      maxX: holeMinX,
      minZ: holeMinZ,
      maxZ: holeMaxZ,
    });
  }
  if (holeMaxX < box.maxX) {
    pieces.push({
      minX: holeMaxX,
      maxX: box.maxX,
      minZ: holeMinZ,
      maxZ: holeMaxZ,
    });
  }
  return pieces;
}

interface FenceSpan {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Splits a span around one blocker on a single axis, keeping the parts that do
 * not overlap.
 */
function splitSpanAround(
  span: FenceSpan,
  start: number,
  end: number,
  axis: 'x' | 'z',
): FenceSpan[] {
  const spanStart = axis === 'x' ? span.minX : span.minZ;
  const spanEnd = axis === 'x' ? span.maxX : span.maxZ;
  if (end <= spanStart || start >= spanEnd) {
    return [span];
  }
  const parts: FenceSpan[] = [];
  if (start > spanStart) {
    parts.push(
      axis === 'x' ? { ...span, maxX: start } : { ...span, maxZ: start },
    );
  }
  if (end < spanEnd) {
    parts.push(axis === 'x' ? { ...span, minX: end } : { ...span, minZ: end });
  }
  return parts;
}

/**
 * Removes the parts of a fence run covered by an obstacle, keeping the rest
 * solid. A yard fence that runs behind a building must still block along its
 * uncovered length instead of disappearing entirely.
 */
function subtractOverlaps(
  box: TileWorldRect,
  blockers: readonly TileWorldRect[],
): FenceSpan[] {
  const axis: 'x' | 'z' =
    box.maxX - box.minX >= box.maxZ - box.minZ ? 'x' : 'z';
  let spans: FenceSpan[] = [box];
  for (const blocker of blockers) {
    if (!rectsOverlap(box, blocker)) {
      continue;
    }
    const start = axis === 'x' ? blocker.minX : blocker.minZ;
    const end = axis === 'x' ? blocker.maxX : blocker.maxZ;
    spans = spans.flatMap((span) => splitSpanAround(span, start, end, axis));
  }
  return spans.filter(
    (span) => span.maxX - span.minX > 1e-6 && span.maxZ - span.minZ > 1e-6,
  );
}

function addFenceObstacles(
  obstacles: RectObstacle[],
  prefix: string,
  runs: readonly { tx: number; tz: number; tw: number; td: number }[],
  blockers: TileWorldRect[] = [],
): void {
  runs.forEach((run, index) => {
    const box = tileRectToWorld(run);
    const spans = subtractOverlaps(box, blockers);
    spans.forEach((span, spanIndex) => {
      const suffix = spans.length > 1 ? `-${spanIndex}` : '';
      obstacles.push({
        id: `${prefix}-${index}${suffix}`,
        ...span,
      });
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
// biome-ignore lint/complexity/useMaxParams: signature is shared by collision consumers across lanes
export function getActiveObstacles(
  coops: readonly CoopFootprintSource[],
  dataCenterLevel = 0,
  buildings?: Pick<
    BuildingsState,
    'barnBuilt' | 'silo' | 'dairy' | 'bakery' | 'wellBuilt' | 'pierBuilt'
  >,
  truck?: Pick<PickupTruckState, 'phase' | 'x' | 'z'>,
  lamps: readonly boolean[] = [],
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

  // The cattle area shares the barn's requirement: its fenced yard only
  // exists once both the barn and the cattle area are built.
  if (buildings?.dairy.built && buildings.barnBuilt) {
    addFenceObstacles(obstacles, 'cattle-fence', CATTLE_YARD_FENCE_RUNS);
  }

  if (buildings?.bakery) {
    obstacles.push(obstacleFromCollider('bakery', BAKERY_COLLIDER));
  }

  if (buildings?.wellBuilt) {
    obstacles.push(obstacleFromCollider('well', WELL_COLLIDER));
  }

  // The bushes are a static 5×1 decor strip between the datacenter and barn.
  obstacles.push(obstacleFromCollider('bushes', BUSHES_COLLIDER));

  // The single sales stand is always present on the farm and blocks movement.
  obstacles.push(obstacleFromCollider('stand', STAND_COLLIDER));

  if (dataCenterLevel > 0) {
    obstacles.push(obstacleFromCollider('data-center', DATA_CENTER_COLLIDER));
  }

  obstacles.push(obstacleFromCollider('trash', TRASH_COLLIDER));

  // The pond is water. The pier overlays 1 bank tile + 3 pond tiles and is
  // walkable only while built, so carve it out of the pond footprint then.
  if (buildings?.pierBuilt) {
    const pier = tileRectToWorld(TILE_PLACEMENTS.pier);
    subtractRect(POND_COLLIDER, pier).forEach((piece, index) => {
      obstacles.push({ id: `pond-${index}`, ...piece });
    });
  } else {
    obstacles.push(obstacleFromCollider('pond', POND_COLLIDER));
  }

  // Built lamp posts block the centre 50% (0.5×0.5 tile) of their pad tile.
  if (lamps.length > 0) {
    LAMP_POSTS.forEach((post, index) => {
      if (lamps[index] !== true) {
        return;
      }
      obstacles.push({
        id: `lamp-${index}`,
        minX: post.x - simulationConfig.lampCentreHalf,
        maxX: post.x + simulationConfig.lampCentreHalf,
        minZ: post.z - simulationConfig.lampCentreHalf,
        maxZ: post.z + simulationConfig.lampCentreHalf,
      });
    });
  }

  const truckObstacle = truck ? getTruckObstacle(truck) : null;
  if (truckObstacle) {
    obstacles.push(truckObstacle);
  }

  return obstacles;
}

function pushOutOfObstacle(point: Vec2, obstacle: RectObstacle): Vec2 {
  const minX = obstacle.minX - simulationConfig.worker.radius;
  const maxX = obstacle.maxX + simulationConfig.worker.radius;
  const minZ = obstacle.minZ - simulationConfig.worker.radius;
  const maxZ = obstacle.maxZ + simulationConfig.worker.radius;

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
    Partial<Pick<GameState, 'dataCenterLevel' | 'truck' | 'lamps'>>,
  point: Vec2,
): Vec2 {
  return resolveWorkerPosition(
    point,
    getActiveObstacles(
      state.coops,
      state.dataCenterLevel ?? 0,
      state.buildings,
      state.truck,
      state.lamps ?? [],
    ),
  );
}
