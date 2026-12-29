import { worldConfig } from '#/config';
import type { TilePoint, TileRect } from '#/game/layout/grid';
import {
  generateIslandLayout,
  getApronCells,
  getCustomerAreaRects,
  type IslandLayout,
} from '#/game/layout/island-layout';
import { FARM_MAP_TILE_EXTENTS } from '#/game/layout/spatial';
import {
  FARM_TILE_BOUNDS,
  GATE_TILE_RECT,
  TILE_PATH_SEGMENTS,
  TILE_PLACEMENTS,
} from '#/game/layout/tile-map';

/**
 * Authored surface map: one sparse matrix cell per 1×1 world tile, shared by
 * the merged island mesh renderer, the navigation grid and the REDPILL debug
 * overlay. Only terrain lives here — buildings, props, fences and actors are
 * overlays that never bake into the island mesh.
 *
 * The island footprint is seed-driven: the fixed 28×33 farm yard plus a
 * jagged grass apron on the west and east sides and the customer pavement /
 * road rows spanning the widest road-side extent. Void cells are absent.
 */
export type SurfaceType =
  'grass' | 'dirt' | 'path_with_rocks' | 'sidewalk' | 'road' | 'water';

export const SURFACE_TYPES: readonly SurfaceType[] = [
  'grass',
  'dirt',
  'path_with_rocks',
  'sidewalk',
  'road',
  'water',
];

/** Dirt strips rendered with the rocky variant of the dirt atlas tile. */
const ROCKY_PATH_IDS: ReadonlySet<string> = new Set([
  'path-north-link',
  'path-stand-approach',
]);

export interface CellPermissions {
  /** Player and NPCs may stand on the cell. */
  walk: boolean;
  /** Vehicles may drive over the cell. */
  drive: boolean;
  /** Fish and ducks may swim in the cell. */
  swim: boolean;
  /** Permanently blocked for every actor kind. */
  blocked: boolean;
}

export interface SurfaceMap {
  bounds: { minTX: number; maxTX: number; minTZ: number; maxTZ: number };
  /** Sparse occupied cells (terrain only; void cells are absent). */
  cells: Map<string, SurfaceType>;
  /** Seed the island apron was generated from. */
  seed: number;
}

export const CELL_KEY_SEPARATOR = ',';

export function cellKey(tx: number, tz: number): string {
  return `${tx}${CELL_KEY_SEPARATOR}${tz}`;
}

export function parseCellKey(key: string): TilePoint {
  const [tx, tz] = key.split(CELL_KEY_SEPARATOR).map(Number);
  return { tx: tx ?? 0, tz: tz ?? 0 };
}

/**
 * Visits every integer cell that overlaps `rect`. Rects are authored in
 * fraction tiles (fences/pavement extend past whole tiles), so the loop
 * rounds outward to the covering integer cells.
 */
function forEachCell(rect: TileRect, visit: (tx: number, tz: number) => void) {
  const minTX = Math.floor(rect.tx);
  const maxTX = Math.ceil(rect.tx + rect.tw);
  const minTZ = Math.floor(rect.tz);
  const maxTZ = Math.ceil(rect.tz + rect.td);
  for (let tz = minTZ; tz < maxTZ; tz += 1) {
    for (let tx = minTX; tx < maxTX; tx += 1) {
      visit(tx, tz);
    }
  }
}

function paintRect(
  cells: Map<string, SurfaceType>,
  rect: TileRect,
  surface: SurfaceType,
) {
  forEachCell(rect, (tx, tz) => {
    cells.set(cellKey(tx, tz), surface);
  });
}

function isInsideYard(tx: number, tz: number): boolean {
  return (
    tx >= FARM_TILE_BOUNDS.minTX &&
    tx < FARM_TILE_BOUNDS.maxTX &&
    tz >= FARM_TILE_BOUNDS.minTZ &&
    tz < FARM_TILE_BOUNDS.maxTZ
  );
}

/** Integer bounds covering the full decorated map, fences and road included. */
export const SURFACE_MAP_BOUNDS = {
  minTX: Math.floor(FARM_MAP_TILE_EXTENTS.minTX),
  maxTX: Math.ceil(FARM_MAP_TILE_EXTENTS.maxTX),
  minTZ: Math.floor(FARM_MAP_TILE_EXTENTS.minTZ),
  maxTZ: Math.ceil(FARM_MAP_TILE_EXTENTS.maxTZ),
} as const;

function paintFarmYard(cells: Map<string, SurfaceType>): void {
  for (let tz = FARM_TILE_BOUNDS.minTZ; tz < FARM_TILE_BOUNDS.maxTZ; tz += 1) {
    for (
      let tx = FARM_TILE_BOUNDS.minTX;
      tx < FARM_TILE_BOUNDS.maxTX;
      tx += 1
    ) {
      cells.set(cellKey(tx, tz), 'grass');
    }
  }
}

function paintCustomerArea(
  cells: Map<string, SurfaceType>,
  layout: IslandLayout,
): void {
  const rects = getCustomerAreaRects(layout);
  paintRect(cells, rects.pavementWest, 'sidewalk');
  paintRect(cells, rects.pavementEast, 'sidewalk');
  paintRect(cells, rects.road, 'road');
  // Crosswalk is a sidewalk surface; permissions keep it off-limits to walkers.
  paintRect(cells, GATE_TILE_RECT, 'sidewalk');
}

function paintApron(
  cells: Map<string, SurfaceType>,
  layout: IslandLayout,
): void {
  for (const cell of getApronCells(layout)) {
    cells.set(cellKey(cell.tx, cell.tz), 'grass');
  }
}

function paintDirtPaths(cells: Map<string, SurfaceType>): void {
  for (const segment of TILE_PATH_SEGMENTS) {
    const surface: SurfaceType = ROCKY_PATH_IDS.has(segment.id)
      ? 'path_with_rocks'
      : 'dirt';
    paintRect(
      cells,
      { tx: segment.tx, tz: segment.tz, tw: segment.tw, td: segment.td },
      surface,
    );
  }
}

/**
 * Builds the sparse surface matrix from the shared authored descriptors and
 * the seed-driven island layout. Every cell inside the fenced yard starts as
 * grass; the jagged side apron, road, pavement, pond and dirt paths are
 * painted over it.
 */
export function buildSurfaceMap(
  seed: number | IslandLayout = worldConfig.defaultIslandSeed,
): SurfaceMap {
  const layout = typeof seed === 'number' ? generateIslandLayout(seed) : seed;
  const cells = new Map<string, SurfaceType>();
  const resolvedSeed = typeof seed === 'number' ? seed : layout.seed;

  paintFarmYard(cells);
  paintApron(cells, layout);
  paintCustomerArea(cells, layout);
  // Pond becomes water cells in the terrain itself.
  paintRect(cells, TILE_PLACEMENTS.pond, 'water');
  paintDirtPaths(cells);

  return {
    bounds: { ...SURFACE_MAP_BOUNDS },
    cells,
    seed: resolvedSeed,
  };
}

/** Surface of a cell, or `null` for void (outside the island). */
export function surfaceAt(
  map: SurfaceMap,
  tx: number,
  tz: number,
): SurfaceType | null {
  return map.cells.get(cellKey(tx, tz)) ?? null;
}

export function isVoidCell(map: SurfaceMap, tx: number, tz: number): boolean {
  return !map.cells.has(cellKey(tx, tz));
}

/**
 * Base permissions implied by the terrain surface alone. Dynamic blockers
 * (built buildings, fences, lamps, the pickup truck) are layered on top by the
 * navigation module using the same collider data as movement.
 */
export function getBasePermissions(
  map: SurfaceMap,
  tx: number,
  tz: number,
): CellPermissions {
  const surface = surfaceAt(map, tx, tz);
  if (surface === null) {
    return { walk: false, drive: false, swim: false, blocked: true };
  }
  const inYard = isInsideYard(tx, tz);
  switch (surface) {
    case 'grass':
      return { walk: inYard, drive: false, swim: false, blocked: !inYard };
    case 'dirt':
    case 'path_with_rocks':
      return { walk: true, drive: false, swim: false, blocked: false };
    case 'water':
      return { walk: false, drive: false, swim: true, blocked: false };
    case 'road':
      return { walk: false, drive: true, swim: false, blocked: false };
    case 'sidewalk': {
      const isCrosswalk =
        tz === GATE_TILE_RECT.tz &&
        tx >= GATE_TILE_RECT.tx &&
        tx < GATE_TILE_RECT.tx + GATE_TILE_RECT.tw;
      // Pavement is customers-only; the crosswalk also admits the truck.
      return {
        walk: false,
        drive: isCrosswalk,
        swim: false,
        blocked: !isCrosswalk,
      };
    }
  }
}

/**
 * Parses a world-space point into a grid cell. Mirrors the runtime tile grid
 * convention (cell `(tx, tz)` covers `[tx, tx+1) × [tz, tz+1)`).
 */
export function worldToCell(x: number, z: number): TilePoint {
  return { tx: Math.floor(x), tz: Math.floor(z) };
}

/** Centre of a cell in world units. */
export function cellToWorldCenter(cell: TilePoint): { x: number; z: number } {
  return { x: cell.tx + 0.5, z: cell.tz + 0.5 };
}
