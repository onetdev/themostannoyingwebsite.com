import { mulberry32 } from '@maw/utils/random';
import { EGG_TOWER_CONFIG } from '#/config';
import type { TilePoint, TileRect } from './grid';
import {
  CUSTOMER_AREA_ROWS,
  MAX_APRON_DEPTH,
  MIN_APRON_DEPTH,
  PAVEMENT_ROWS,
  ROAD_END_EXTRA_TILES,
  ROAD_ROWS,
} from './spatial';
import { FARM_TILE_BOUNDS, GATE_TILE_RECT } from './tile-map';

/**
 * Seed-driven jagged island layout.
 *
 * The farm yard stays a fixed 28×24 rectangle; the west and east sides get a
 * random grass apron MIN_APRON_DEPTH..MAX_APRON_DEPTH cells deep per farm row. Each
 * apron row is a solid strip touching the farm cell across the fence line, so
 * every apron cell is 4-connected to the farm (no diagonal-only or detached
 * cells). The customer pavement and road rows use one shared apron depth per
 * side so they stay straight rectangles spanning farm width + apron. The road
 * rows have no apron past the road: the road's outer edge is the island edge.
 * The pavement and road rows also stretch ROAD_END_EXTRA_TILES past the apron
 * on each end.
 */
export const DEFAULT_ISLAND_SEED = EGG_TOWER_CONFIG.world.defaultIslandSeed;

/** A decorative plant on an apron cell. */
export type ApronPlantKind = 'shrub' | 'tree';

export interface ApronPlant extends TilePoint {
  kind: ApronPlantKind;
  side: ApronSide;
}

export interface IslandLayout {
  seed: number;
  /** Apron depth per farm row, indexed by `tz - FARM_TILE_BOUNDS.minTZ`. */
  westDepths: readonly number[];
  eastDepths: readonly number[];
  /** Shared apron depth for the pavement + road rows on each side. */
  roadWestDepth: number;
  roadEastDepth: number;
  /** Decorative plants on the west/east farm-row apron cells. */
  plants: readonly ApronPlant[];
  /** Pure inlet: which apron cell carries the guaranteed east-side tree. */
  eastTreeCell: TilePoint | null;
}

export const APRON_SIDES = ['west', 'east'] as const;
export type ApronSide = (typeof APRON_SIDES)[number];

export const FARM_ROW_COUNT = FARM_TILE_BOUNDS.maxTZ - FARM_TILE_BOUNDS.minTZ;

/** Probability that an apron cell gets a plant. */
export const APRON_PLANT_CHANCE = EGG_TOWER_CONFIG.world.apronPlantChance;
/** Probability that a planted apron cell is a tree rather than a shrub. */
export const APRON_TREE_CHANCE = EGG_TOWER_CONFIG.world.apronTreeChance;

/** A random 32-bit island seed for a fresh farm. */
export function rollIslandSeed(random: () => number = Math.random): number {
  return Math.floor(random() * 0xffffffff) >>> 0;
}

function randomDepth(rand: () => number): number {
  const span = MAX_APRON_DEPTH - MIN_APRON_DEPTH + 1;
  return MIN_APRON_DEPTH + Math.min(span - 1, Math.floor(rand() * span));
}

function buildDepthRow(rand: () => number, count: number): number[] {
  return Array.from({ length: count }, () => randomDepth(rand));
}

function apronCellsFor(
  side: ApronSide,
  depths: readonly number[],
): TilePoint[] {
  const cells: TilePoint[] = [];
  depths.forEach((depth, row) => {
    const tz = FARM_TILE_BOUNDS.minTZ + row;
    for (let step = 0; step < depth; step += 1) {
      const tx =
        side === 'west'
          ? FARM_TILE_BOUNDS.minTX - 1 - step
          : FARM_TILE_BOUNDS.maxTX + step;
      cells.push({ tx, tz });
    }
  });
  return cells;
}

interface PlantDraw {
  plants: ApronPlant[];
  eastCells: TilePoint[];
}

/**
 * Picks the plants on every apron cell. Draw order is fixed per side/row/cell
 * so the same seed always produces the same plants.
 */
function buildPlants(
  rand: () => number,
  westDepths: readonly number[],
  eastDepths: readonly number[],
): PlantDraw {
  const plants: ApronPlant[] = [];
  const eastCells: TilePoint[] = [];
  for (const side of APRON_SIDES) {
    const depths = side === 'west' ? westDepths : eastDepths;
    for (const cell of apronCellsFor(side, depths)) {
      if (side === 'east') {
        eastCells.push(cell);
      }
      if (rand() >= APRON_PLANT_CHANCE) {
        continue;
      }
      const kind: ApronPlantKind =
        rand() < APRON_TREE_CHANCE ? 'tree' : 'shrub';
      plants.push({ ...cell, kind, side });
    }
  }
  return { plants, eastCells };
}

/**
 * Picks the guaranteed east-side tree: a random east apron cell, preferring a
 * cell that did not already roll a plant so the tree always reads as its own
 * marker. Pure and seeded: the same seed yields the same cell.
 */
function pickEastTreeCell(
  rand: () => number,
  plants: readonly ApronPlant[],
  eastCells: readonly TilePoint[],
): TilePoint | null {
  if (eastCells.length === 0) {
    return null;
  }
  const planted = new Set(plants.map((plant) => `${plant.tx},${plant.tz}`));
  const bare = eastCells.filter(
    (cell) => !planted.has(`${cell.tx},${cell.tz}`),
  );
  const pool = bare.length > 0 ? bare : eastCells;
  const index = Math.floor(rand() * pool.length);
  return pool[Math.min(index, pool.length - 1)] ?? null;
}

function ensureEastTree(draw: PlantDraw, rand: () => number): TilePoint | null {
  const cell = pickEastTreeCell(rand, draw.plants, draw.eastCells);
  if (!cell) {
    return null;
  }
  const existing = draw.plants.find(
    (plant) => plant.tx === cell.tx && plant.tz === cell.tz,
  );
  if (existing) {
    existing.kind = 'tree';
  } else {
    draw.plants.push({ ...cell, kind: 'tree', side: 'east' });
  }
  return { tx: cell.tx, tz: cell.tz };
}

/**
 * Pure seeded generator for the island apron shape and its vegetation.
 * Uses a local PRNG stream so gameplay RNG (`state.rngState`) is untouched.
 */
export function generateIslandLayout(
  seed: number = DEFAULT_ISLAND_SEED,
): IslandLayout {
  const rand = mulberry32(seed >>> 0);
  const westDepths = buildDepthRow(rand, FARM_ROW_COUNT);
  const eastDepths = buildDepthRow(rand, FARM_ROW_COUNT);
  const roadWestDepth = randomDepth(rand);
  const roadEastDepth = randomDepth(rand);
  const draw = buildPlants(rand, westDepths, eastDepths);
  const eastTreeCell = ensureEastTree(draw, rand);
  return {
    seed,
    westDepths,
    eastDepths,
    roadWestDepth,
    roadEastDepth,
    plants: draw.plants,
    eastTreeCell,
  };
}

export interface CustomerAreaRects {
  pavementWest: TileRect;
  pavementEast: TileRect;
  road: TileRect;
}

/**
 * Customer pavement (split around the crosswalk) and 2-way road rectangles for
 * a layout: farm width plus the shared road-row apron on each side.
 */
export function getCustomerAreaRects(
  layout: IslandLayout = generateIslandLayout(),
): CustomerAreaRects {
  const minTX =
    FARM_TILE_BOUNDS.minTX - layout.roadWestDepth - ROAD_END_EXTRA_TILES;
  const maxTX =
    FARM_TILE_BOUNDS.maxTX + layout.roadEastDepth + ROAD_END_EXTRA_TILES;
  const pavementTZ = FARM_TILE_BOUNDS.maxTZ;
  const roadTZ = pavementTZ + PAVEMENT_ROWS;
  return {
    pavementWest: {
      tx: minTX,
      tz: pavementTZ,
      tw: GATE_TILE_RECT.tx - minTX,
      td: PAVEMENT_ROWS,
    },
    pavementEast: {
      tx: GATE_TILE_RECT.tx + GATE_TILE_RECT.tw,
      tz: pavementTZ,
      tw: maxTX - (GATE_TILE_RECT.tx + GATE_TILE_RECT.tw),
      td: PAVEMENT_ROWS,
    },
    road: {
      tx: minTX,
      tz: roadTZ,
      tw: maxTX - minTX,
      td: ROAD_ROWS,
    },
  };
}

export interface ApronCell extends TilePoint {
  side: ApronSide;
}

/** Absolute apron cell list (west + east farm-row cells) for a layout. */
export function getApronCells(layout: IslandLayout): ApronCell[] {
  return APRON_SIDES.flatMap((side) =>
    apronCellsFor(
      side,
      side === 'west' ? layout.westDepths : layout.eastDepths,
    ).map((cell) => ({ ...cell, side })),
  );
}

/** True when a tile is an apron cell (not farm, pavement, road or void). */
export function isApronCell(
  layout: IslandLayout,
  tx: number,
  tz: number,
): boolean {
  const row = tz - FARM_TILE_BOUNDS.minTZ;
  if (row < 0 || row >= FARM_ROW_COUNT) {
    return false;
  }
  const westDepth = layout.westDepths[row] ?? 0;
  const eastDepth = layout.eastDepths[row] ?? 0;
  return (
    (tx < FARM_TILE_BOUNDS.minTX && tx >= FARM_TILE_BOUNDS.minTX - westDepth) ||
    (tx >= FARM_TILE_BOUNDS.maxTX && tx < FARM_TILE_BOUNDS.maxTX + eastDepth)
  );
}

/** Number of customer/road rows south of the farm (pavement + road). */
export const CUSTOMER_AREA_ROW_COUNT = CUSTOMER_AREA_ROWS;

/** Extra walking distance customers travel past the pavement edges. */
const CUSTOMER_EDGE_MARGIN = 2;

export interface CustomerTravelSpan {
  spawnX: number;
  exitX: number;
  z: number;
}

/**
 * Customer entry/exit X coordinates for the pavement row: just past the
 * pavement's outer edge on each side (farm width + road-row apron).
 */
export function getCustomerTravelSpan(
  layout: IslandLayout = generateIslandLayout(),
): CustomerTravelSpan {
  return {
    spawnX:
      FARM_TILE_BOUNDS.minTX - layout.roadWestDepth - CUSTOMER_EDGE_MARGIN,
    exitX: FARM_TILE_BOUNDS.maxTX + layout.roadEastDepth + CUSTOMER_EDGE_MARGIN,
    z: FARM_TILE_BOUNDS.maxTZ + 0.5,
  };
}
