import type { TileRect } from './grid';
import {
  CATTLE_GATE_TILE,
  CHICKEN_GATE_TILE,
  TILE_PLACEMENTS,
} from './tile-map';

/**
 * Off-grid 20 px (0.2 tile) fence strips around the two walkable yards. The
 * gate tiles are deliberate 1×1 openings in the strips so the player can step
 * through while animals stay inside their own roam bounds.
 */
export const CHICKEN_YARD_FENCE_RUNS: readonly TileRect[] = [
  { tx: 5, tz: 9, tw: 8, td: 0.2 },
  { tx: 5, tz: 9.2, tw: 0.2, td: 2.8 },
  { tx: 5, tz: 12, tw: 0.2, td: 1 },
  { tx: 5, tz: 14, tw: 0.2, td: 0.8 },
  { tx: 12.8, tz: 9.2, tw: 0.2, td: 5.8 },
  { tx: 5, tz: 14.8, tw: 8, td: 0.2 },
];

export const CATTLE_YARD_FENCE_RUNS: readonly TileRect[] = [
  { tx: -13, tz: 15, tw: 5, td: 0.2 },
  { tx: -13, tz: 15.2, tw: 0.2, td: 3.8 },
  { tx: -8.2, tz: 15.2, tw: 0.2, td: 0.8 },
  { tx: -8.2, tz: 17, tw: 0.2, td: 1.8 },
  { tx: -12.8, tz: 18.8, tw: 4.8, td: 0.2 },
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
export const CATTLE_YARD_RECT = TILE_PLACEMENTS.dairy;

/** True when a point lies inside the chicken yard rectangle (including fence). */
export function isPointInChickenYard(point: { x: number; z: number }): boolean {
  return (
    point.x >= CHICKEN_YARD_RECT.tx &&
    point.x <= CHICKEN_YARD_RECT.tx + CHICKEN_YARD_RECT.tw &&
    point.z >= CHICKEN_YARD_RECT.tz &&
    point.z <= CHICKEN_YARD_RECT.tz + CHICKEN_YARD_RECT.td
  );
}
