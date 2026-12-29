import type * as THREE from 'three';
import { simulationConfig } from '#/config';
import {
  buildNavGrid,
  type CellPermissions,
  cellPermissions,
  type GameState,
  getPurchaseStations,
  NAV_WALK,
  type NavGrid,
  nearestWalkable,
  permissionsAt,
  type SurfaceMap,
  type Vec2,
  worldToCell,
} from '#/game';

/**
 * Grid-math picker: ray -> ground plane -> integer cell -> permission lookup.
 * No mesh raycasting, so picking is pure data lookup against the same
 * permission grid the simulation navigation uses.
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

/** Loose spatial lookup of entities (actors/buildings) by their tile. */
export interface EntityTarget {
  id: string;
  tx: number;
  tz: number;
  /** Extent in cells around the anchor (default 0 = single cell). */
  radius?: number;
}

/** Effective walk permission for a cell (nav grid = surface + live colliders). */
export function isCellWalkable(grid: NavGrid, tx: number, tz: number): boolean {
  return (permissionsAt(grid, tx, tz) & NAV_WALK) === NAV_WALK;
}

/** Returns permissions for the debug overlay / tests. */
export function cellPermissionsAt(
  grid: NavGrid,
  tx: number,
  tz: number,
): CellPermissions {
  return cellPermissions(grid, tx, tz);
}

/** BFS nearest walkable cell within `radius` cells (shared with nav). */
export function nearestWalkableCell(
  grid: NavGrid,
  cell: { tx: number; tz: number },
  radius = simulationConfig.navigation.nearestWalkableRadius,
): { tx: number; tz: number } | null {
  return nearestWalkable(grid, { x: cell.tx + 0.5, z: cell.tz + 0.5 }, radius);
}

function findPadAt(
  state: GameState,
  point: Vec2,
  tx: number,
  tz: number,
): { id: string } | null {
  const station = getPurchaseStations(state).find((entry) => {
    // Plot stations cover a multi-tile rectangle; pads are their anchor tile.
    if (entry.width !== undefined && entry.depth !== undefined) {
      return (
        Math.abs(point.x - entry.x) <= entry.width / 2 &&
        Math.abs(point.z - entry.z) <= entry.depth / 2
      );
    }
    const cell = worldToCell(entry.x, entry.z);
    return cell.tx === tx && cell.tz === tz;
  });
  return station ? { id: station.id } : null;
}

/** Builds the live nav grid then resolves a pick against it. */
export function resolvePick(
  map: SurfaceMap,
  state: GameState,
  point: Vec2,
  entities: readonly EntityTarget[] = [],
): PickResult {
  const grid = buildNavGrid(map, state);
  return resolvePickOnGrid(grid, state, point, entities);
}

/**
 * Resolves a click priority chain against a prebuilt grid:
 * 1. purchase pad tile -> pad,
 * 2. entity (actor/building footprint) -> entity,
 * 3. walkable ground -> ground; blocked -> nearest walkable or blocked.
 */
export function resolvePickOnGrid(
  grid: NavGrid,
  state: GameState,
  point: Vec2,
  entities: readonly EntityTarget[] = [],
): PickResult {
  const cell = worldToCell(point.x, point.z);
  const pad = findPadAt(state, point, cell.tx, cell.tz);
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
  if (isCellWalkable(grid, cell.tx, cell.tz)) {
    return {
      priority: 'ground',
      cell,
      point: { x: cell.tx + 0.5, z: cell.tz + 0.5 },
    };
  }
  const nearest = nearestWalkableCell(grid, cell);
  if (nearest) {
    return {
      priority: 'blocked',
      cell,
      point: { x: nearest.tx + 0.5, z: nearest.tz + 0.5 },
    };
  }
  return { priority: 'blocked', cell, point };
}
