import {
  COOP_PLOT_HALF_DEPTH,
  COOP_PLOT_HALF_WIDTH,
  clampToFarmBounds,
  FARM_LAYOUT,
  QUEUE_STAND,
} from './config';
import type { BuildingsState, CoopState, GameState, Vec2 } from './types';

export interface RectObstacle {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const WORKER_RADIUS = 0.35;

const BARN_HALF_WIDTH = 1.95;
const BARN_HALF_DEPTH = 1.5;
const STAND_HALF_WIDTH = 1.7;
const STAND_HALF_DEPTH = 0.9;

type CoopFootprintSource =
  | Pick<CoopState, 'x' | 'z' | 'unlocked'>
  | { x: number; z: number; unlocked?: boolean };

/**
 * Axis-aligned footprints of the farm buildings that block movement. Locked
 * coop plots are flat ground markers, so they do not block movement.
 */
export function getActiveObstacles(
  coops: readonly CoopFootprintSource[],
  skyscraperLevel = 0,
  buildings?: Pick<BuildingsState, 'barnBuilt' | 'silo' | 'dairy' | 'bakery'>,
): RectObstacle[] {
  const obstacles: RectObstacle[] = [];

  for (const coop of coops) {
    if (coop.unlocked === false) {
      continue;
    }
    obstacles.push({
      id: `coop-${coop.x}-${coop.z}`,
      minX: coop.x - COOP_PLOT_HALF_WIDTH,
      maxX: coop.x + COOP_PLOT_HALF_WIDTH,
      minZ: coop.z - COOP_PLOT_HALF_DEPTH,
      maxZ: coop.z + COOP_PLOT_HALF_DEPTH,
    });
  }

  // The barn footprint only blocks movement once the barn is actually built;
  // the unpurchased plot is just a flat ground pad.
  if (buildings?.barnBuilt) {
    obstacles.push({
      id: 'kitchen',
      minX: FARM_LAYOUT.kitchen.x - BARN_HALF_WIDTH,
      maxX: FARM_LAYOUT.kitchen.x + BARN_HALF_WIDTH,
      minZ: FARM_LAYOUT.kitchen.z - BARN_HALF_DEPTH,
      maxZ: FARM_LAYOUT.kitchen.z + BARN_HALF_DEPTH,
    });
  }

  if (buildings?.silo.built) {
    obstacles.push({
      id: 'silo',
      minX: FARM_LAYOUT.silo.x - 0.85,
      maxX: FARM_LAYOUT.silo.x + 0.85,
      minZ: FARM_LAYOUT.silo.z - 0.85,
      maxZ: FARM_LAYOUT.silo.z + 0.85,
    });
  }

  if (buildings?.dairy.built) {
    obstacles.push({
      id: 'dairy',
      minX: FARM_LAYOUT.dairy.x - 1.9,
      maxX: FARM_LAYOUT.dairy.x + 1.9,
      minZ: FARM_LAYOUT.dairy.z - 1.4,
      maxZ: FARM_LAYOUT.dairy.z + 1.4,
    });
  }

  if (buildings?.bakery) {
    obstacles.push({
      id: 'bakery',
      minX: FARM_LAYOUT.bakery.x - 0.78,
      maxX: FARM_LAYOUT.bakery.x + 0.78,
      minZ: FARM_LAYOUT.bakery.z - 0.65,
      maxZ: FARM_LAYOUT.bakery.z + 0.65,
    });
  }

  // The single sales stand is always present on the farm and blocks movement.
  obstacles.push({
    id: 'stand',
    minX: QUEUE_STAND.x - STAND_HALF_WIDTH,
    maxX: QUEUE_STAND.x + STAND_HALF_WIDTH,
    minZ: QUEUE_STAND.z - STAND_HALF_DEPTH,
    maxZ: QUEUE_STAND.z + STAND_HALF_DEPTH,
  });

  if (skyscraperLevel > 0) {
    obstacles.push({
      id: 'skyscraper',
      minX: FARM_LAYOUT.skyscraper.x - 2.7,
      maxX: FARM_LAYOUT.skyscraper.x + 2.7,
      minZ: FARM_LAYOUT.skyscraper.z - 2.7,
      maxZ: FARM_LAYOUT.skyscraper.z + 2.7,
    });
  }

  obstacles.push({
    id: 'trash',
    minX: FARM_LAYOUT.trash.x - 0.5,
    maxX: FARM_LAYOUT.trash.x + 0.5,
    minZ: FARM_LAYOUT.trash.z - 0.4,
    maxZ: FARM_LAYOUT.trash.z + 0.4,
  });

  obstacles.push({
    id: 'pond',
    minX: FARM_LAYOUT.pond.x - FARM_LAYOUT.pond.width / 2,
    maxX: FARM_LAYOUT.pond.x + FARM_LAYOUT.pond.width / 2,
    minZ: FARM_LAYOUT.pond.z - FARM_LAYOUT.pond.depth / 2,
    maxZ: FARM_LAYOUT.pond.z + FARM_LAYOUT.pond.depth / 2,
  });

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
  let resolved = clampToFarmBounds(point);

  for (let pass = 0; pass < 3; pass += 1) {
    let changed = false;
    for (const obstacle of obstacles) {
      const next = pushOutOfObstacle(resolved, obstacle);
      if (next.x !== resolved.x || next.z !== resolved.z) {
        resolved = clampToFarmBounds(next);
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
    Partial<Pick<GameState, 'skyscraperLevel'>>,
  point: Vec2,
): Vec2 {
  return resolveWorkerPosition(
    point,
    getActiveObstacles(
      state.coops,
      state.skyscraperLevel ?? 0,
      state.buildings,
    ),
  );
}
