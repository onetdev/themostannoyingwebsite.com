import type { TileRect } from './grid';
import { FENCE_STRIP_TILES, type NamedTileRect } from './spatial';
import {
  CATTLE_GATE_TILE,
  CHICKEN_GATE_TILE,
  COOP_HOUSE_TILE_RECT,
  TILE_PLACEMENTS,
} from './tile-map';

const CHICKEN_YARD = TILE_PLACEMENTS.chickenArea;
const CATTLE_YARD = TILE_PLACEMENTS.cattleArea;
const COOP_HOUSE = COOP_HOUSE_TILE_RECT;

/**
 * Off-grid 20 px (0.2 tile) fence strips around the two walkable yards. The
 * gate tiles are deliberate 1×1 openings in the strips so the player can step
 * through while animals stay inside their own roam bounds.
 */
export const CHICKEN_YARD_FENCE_RUNS: readonly NamedTileRect[] = [
  {
    id: 'fence-chicken-n',
    tx: CHICKEN_YARD.tx,
    tz: CHICKEN_YARD.tz,
    tw: CHICKEN_YARD.tw,
    td: FENCE_STRIP_TILES,
  },
  {
    id: 'fence-chicken-e',
    tx: CHICKEN_YARD.tx + CHICKEN_YARD.tw - FENCE_STRIP_TILES,
    tz: CHICKEN_YARD.tz + FENCE_STRIP_TILES,
    tw: FENCE_STRIP_TILES,
    td: CHICKEN_YARD.td - FENCE_STRIP_TILES,
  },
  {
    id: 'fence-chicken-s',
    tx: CHICKEN_YARD.tx,
    tz: CHICKEN_YARD.tz + CHICKEN_YARD.td - FENCE_STRIP_TILES,
    tw: CHICKEN_YARD.tw,
    td: FENCE_STRIP_TILES,
  },
  {
    // Along the west side of the 3×3 coop house down to its south wall.
    id: 'fence-chicken-w0',
    tx: CHICKEN_YARD.tx,
    tz: CHICKEN_YARD.tz + FENCE_STRIP_TILES,
    tw: FENCE_STRIP_TILES,
    td: COOP_HOUSE.tz + COOP_HOUSE.td - (CHICKEN_YARD.tz + FENCE_STRIP_TILES),
  },
  {
    id: 'fence-chicken-w1',
    tx: CHICKEN_YARD.tx,
    tz: COOP_HOUSE.tz + COOP_HOUSE.td,
    tw: FENCE_STRIP_TILES,
    td: CHICKEN_GATE_TILE.tz - (COOP_HOUSE.tz + COOP_HOUSE.td),
  },
  {
    id: 'fence-chicken-w2',
    tx: CHICKEN_YARD.tx,
    tz: CHICKEN_GATE_TILE.tz + 1,
    tw: FENCE_STRIP_TILES,
    td:
      CHICKEN_YARD.tz +
      CHICKEN_YARD.td -
      FENCE_STRIP_TILES -
      (CHICKEN_GATE_TILE.tz + 1),
  },
];

export const CATTLE_YARD_FENCE_RUNS: readonly NamedTileRect[] = [
  {
    id: 'fence-cattle-n',
    tx: CATTLE_YARD.tx,
    tz: CATTLE_YARD.tz,
    tw: CATTLE_YARD.tw,
    td: FENCE_STRIP_TILES,
  },
  {
    id: 'fence-cattle-w',
    tx: CATTLE_YARD.tx,
    tz: CATTLE_YARD.tz + FENCE_STRIP_TILES,
    tw: FENCE_STRIP_TILES,
    td: CATTLE_YARD.td - FENCE_STRIP_TILES,
  },
  {
    id: 'fence-cattle-s',
    tx: CATTLE_YARD.tx + FENCE_STRIP_TILES,
    tz: CATTLE_YARD.tz + CATTLE_YARD.td - FENCE_STRIP_TILES,
    tw: CATTLE_YARD.tw - FENCE_STRIP_TILES,
    td: FENCE_STRIP_TILES,
  },
  {
    id: 'fence-cattle-e1',
    tx: CATTLE_YARD.tx + CATTLE_YARD.tw - FENCE_STRIP_TILES,
    tz: CATTLE_YARD.tz + FENCE_STRIP_TILES,
    tw: FENCE_STRIP_TILES,
    td: CATTLE_GATE_TILE.tz - (CATTLE_YARD.tz + FENCE_STRIP_TILES),
  },
  {
    id: 'fence-cattle-e2',
    tx: CATTLE_YARD.tx + CATTLE_YARD.tw - FENCE_STRIP_TILES,
    tz: CATTLE_GATE_TILE.tz + 1,
    tw: FENCE_STRIP_TILES,
    td:
      CATTLE_YARD.tz +
      CATTLE_YARD.td -
      FENCE_STRIP_TILES -
      (CATTLE_GATE_TILE.tz + 1),
  },
];

export const CHICKEN_GATE_RECT: TileRect = {
  tx: CHICKEN_GATE_TILE.tx,
  tz: CHICKEN_GATE_TILE.tz,
  tw: 1,
  td: 1,
};

export const CATTLE_GATE_RECT: TileRect = {
  tx: CATTLE_GATE_TILE.tx,
  tz: CATTLE_GATE_TILE.tz,
  tw: 1,
  td: 1,
};

export const CHICKEN_YARD_RECT = TILE_PLACEMENTS.chickenArea;
export const CATTLE_YARD_RECT = TILE_PLACEMENTS.cattleArea;

const BARN_DOOR_WIDTH = 0.8;
const BARN_DOOR_DEPTH = 0.32;

/** Visual barn door opening across the fence into the cattle/dairy pasture. */
export const BARN_DOOR_RECT: TileRect = {
  tx: TILE_PLACEMENTS.barn.tx + TILE_PLACEMENTS.barn.tw - 1.4,
  tz: TILE_PLACEMENTS.barn.tz + TILE_PLACEMENTS.barn.td - BARN_DOOR_DEPTH / 2,
  tw: BARN_DOOR_WIDTH,
  td: BARN_DOOR_DEPTH,
};

/** True when a point lies inside the chicken yard rectangle (including fence). */
export function isPointInChickenYard(point: { x: number; z: number }): boolean {
  return (
    point.x >= CHICKEN_YARD_RECT.tx &&
    point.x <= CHICKEN_YARD_RECT.tx + CHICKEN_YARD_RECT.tw &&
    point.z >= CHICKEN_YARD_RECT.tz &&
    point.z <= CHICKEN_YARD_RECT.tz + CHICKEN_YARD_RECT.td
  );
}
