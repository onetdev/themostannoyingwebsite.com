import type * as THREE from 'three';
import {
  type CellPermissions,
  type GameState,
  getActiveObstacles,
  getBasePermissions,
  getCoopEggCapacityForBuildings,
  getPurchaseStations,
  type SurfaceMap,
  type Vec2,
  worldToCell,
} from '../../game';

/**
 * Grid-math picker: ray -> ground plane -> integer cell -> permission lookup.
 * No mesh raycasting, so picking is pure data lookup against the same surface
 * map and colliders the simulation uses.
 */
export type PickPriority = 'overlay' | 'pad' | 'entity' | 'ground' | 'blocked';

export interface PickResult {
  priority: PickPriority;
  cell: { tx: number; tz: number };
  /** World-space target (cell centre), adjusted to the nearest walkable cell. */
  point: Vec2;
  /** Station id when the click landed on a purchase pad. */
  stationId?: string;
}

/** Nearest-walkable search radius, in cells. */
export const NEAREST_WALKABLE_RADIUS = 4;

/** Ray-plane intersection helper shared by picking and tests. */
export function groundPointFromRay(
  origin: THREE.Vector3,
  direction: THREE.Vector3,
): Vec2 | null {
  if (Math.abs(direction.y) < 1e-6) {
    return null;
  }
  const distance = -origin.y / direction.y;
  if (distance <= 0) {
    return null;
  }
  return {
    x: origin.x + direction.x * distance,
    z: origin.z + direction.z * distance,
  };
}

function withinYardBounds(map: SurfaceMap, tx: number, tz: number): boolean {
  const { minTX, maxTX, minTZ, maxTZ } = map.bounds;
  return tx >= minTX && tx < maxTX && tz >= minTZ && tz < maxTZ;
}

/**
 * Whether a cell is currently blocked by dynamic colliders (built buildings,
 * fences, lamps, the parked pickup truck). Mirrors the collider list the
 * simulation uses so picking and movement agree.
 */
export function isCellBlocked(
  state: GameState,
  tx: number,
  tz: number,
): boolean {
  const centreX = tx + 0.5;
  const centreZ = tz + 0.5;
  const obstacles = getActiveObstacles(
    state.coops,
    state.dataCenterLevel,
    state.buildings,
    state.truck,
    state.lamps,
  );
  return obstacles.some(
    (box) =>
      centreX >= box.minX &&
      centreX <= box.maxX &&
      centreZ >= box.minZ &&
      centreZ <= box.maxZ,
  );
}

/** Effective walk permission for a cell (surface + dynamic colliders). */
export function isCellWalkable(
  map: SurfaceMap,
  state: GameState,
  tx: number,
  tz: number,
): boolean {
  const permissions = getBasePermissions(map, tx, tz);
  if (!permissions.walk) {
    return false;
  }
  return !isCellBlocked(state, tx, tz);
}

const NEIGHBORS_4: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export interface NearestWalkableQuery {
  map: SurfaceMap;
  state: GameState;
  tx: number;
  tz: number;
  radius?: number;
}

/**
 * BFS nearest walkable cell within `radius` cells (Manhattan distance on the
 * 4-neighbourhood). Returns `null` if none is found.
 */
export function nearestWalkableCell({
  map,
  state,
  tx: startTx,
  tz: startTz,
  radius = NEAREST_WALKABLE_RADIUS,
}: NearestWalkableQuery): { tx: number; tz: number } | null {
  if (isCellWalkable(map, state, startTx, startTz)) {
    return { tx: startTx, tz: startTz };
  }
  let frontier: [number, number][] = [[startTx, startTz]];
  const seen = new Set<string>([`${startTx},${startTz}`]);
  for (let depth = 1; depth <= radius; depth += 1) {
    const nextFrontier: [number, number][] = [];
    for (const [tx, tz] of frontier) {
      for (const [dx, dz] of NEIGHBORS_4) {
        const nx = tx + dx;
        const nz = tz + dz;
        const key = `${nx},${nz}`;
        if (seen.has(key)) {
          continue;
        }
        seen.add(key);
        if (isCellWalkable(map, state, nx, nz)) {
          return { tx: nx, tz: nz };
        }
        nextFrontier.push([nx, nz]);
      }
    }
    frontier = nextFrontier;
  }
  return null;
}

/** Loose spatial lookup of entities (actors/buildings) by their tile. */
export interface EntityTarget {
  id: string;
  tx: number;
  tz: number;
  /** Extent in cells around the anchor (default 0 = single cell). */
  radius?: number;
}

/**
 * Resolves a click priority chain:
 * 1. overlay/modal open -> no pick (handled before calling this),
 * 2. purchase pad tile -> pad,
 * 3. entity (actor/building footprint) -> entity,
 * 4. walkable ground -> ground; blocked -> nearest walkable or blocked.
 */
export function resolvePick(
  map: SurfaceMap,
  state: GameState,
  point: Vec2,
  entities: readonly EntityTarget[] = [],
): PickResult {
  const cell = worldToCell(point.x, point.z);
  const pad = findPadAt(state, cell.tx, cell.tz);
  if (pad) {
    return {
      priority: 'pad',
      cell,
      point: { x: cell.tx + 0.5, z: cell.tz + 0.5 },
      stationId: pad.id,
    };
  }
  const entity = entities.find(
    (entry) =>
      Math.abs(cell.tx - entry.tx) <= (entry.radius ?? 0) &&
      Math.abs(cell.tz - entry.tz) <= (entry.radius ?? 0),
  );
  if (entity) {
    return {
      priority: 'entity',
      cell,
      point: { x: cell.tx + 0.5, z: cell.tz + 0.5 },
    };
  }
  if (
    withinYardBounds(map, cell.tx, cell.tz) &&
    isCellWalkable(map, state, cell.tx, cell.tz)
  ) {
    return {
      priority: 'ground',
      cell,
      point: { x: cell.tx + 0.5, z: cell.tz + 0.5 },
    };
  }
  const nearest = nearestWalkableCell({
    map,
    state,
    tx: cell.tx,
    tz: cell.tz,
  });
  if (nearest) {
    return {
      priority: 'blocked',
      cell,
      point: { x: nearest.tx + 0.5, z: nearest.tz + 0.5 },
    };
  }
  return { priority: 'blocked', cell, point };
}

function findPadAt(
  state: GameState,
  tx: number,
  tz: number,
): { id: string } | null {
  const station = getPurchaseStations(state).find((entry) => {
    const cell = worldToCell(entry.x, entry.z);
    return cell.tx === tx && cell.tz === tz;
  });
  return station ? { id: station.id } : null;
}

/** Returns permissions for the debug overlay / tests. */
export function cellPermissions(
  map: SurfaceMap,
  state: GameState,
  tx: number,
  tz: number,
): CellPermissions {
  const base = getBasePermissions(map, tx, tz);
  if (!base.walk) {
    return base;
  }
  if (isCellBlocked(state, tx, tz)) {
    return { ...base, walk: false, blocked: true };
  }
  return base;
}

export { getCoopEggCapacityForBuildings };
