import { FARM_LAYOUT, STATION_POINTS } from './config';
import {
  arePathsConnected,
  FARM_PATH_PATCHES,
  planDirtPath,
} from './layout/path-network';
import { LAMP_TILE_POSTS, PAD_TILES } from './layout/tile-map';
import { createInitialState } from './sim/simulation';
import {
  getCoopPadPosition,
  getPurchaseStations,
  PURCHASE_PAD_POSITIONS,
} from './stations';

function distanceToDirt(point: { x: number; z: number }): number {
  let best = Number.POSITIVE_INFINITY;
  for (const patch of FARM_PATH_PATCHES) {
    const dx = Math.max(Math.abs(point.x - patch.x) - patch.width / 2, 0);
    const dz = Math.max(Math.abs(point.z - patch.z) - patch.depth / 2, 0);
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}

/** A pad is served when a dirt route reaches it from the player spawn. */
function isServedFromDirt(point: { x: number; z: number }): boolean {
  return planDirtPath(FARM_LAYOUT.playerSpawn, point).length > 0;
}

describe('farm path network', () => {
  it('connects every dirt patch into one continuous network', () => {
    expect(FARM_PATH_PATCHES.length).toBeGreaterThan(5);
    expect(arePathsConnected(FARM_PATH_PATCHES)).toBe(true);
  });

  it('touches the kitchen window and stand on the authored dirt strips', () => {
    expect(distanceToDirt(STATION_POINTS.kitchen)).toBe(0);
    expect(
      distanceToDirt({ x: FARM_LAYOUT.market.x, z: FARM_LAYOUT.market.z - 2 }),
    ).toBe(0);
    expect(FARM_LAYOUT.coops).toHaveLength(1);
    for (const coop of FARM_LAYOUT.coops) {
      const front = getCoopPadPosition(coop, 'quota');
      // The coop pad row sits one tile off the east link on the yard edge.
      expect(distanceToDirt(front)).toBeLessThanOrEqual(1);
      expect(isServedFromDirt(front)).toBe(true);
    }
  });

  it('puts the three coop pads on the west edge of the 8×6 yard', () => {
    const state = createInitialState();
    const coop = state.coops[0];
    if (!coop) throw new Error('expected a single coop');
    const pads = (['hen', 'quota', 'storage'] as const).map((kind) =>
      getCoopPadPosition(coop, kind),
    );
    expect(new Set(pads.map((pad) => `${pad.x},${pad.z}`)).size).toBe(3);
    for (const pad of pads) {
      expect(pad.x).toBeCloseTo(coop.x - 4.5, 5);
      expect(distanceToDirt(pad)).toBeLessThanOrEqual(1);
      expect(isServedFromDirt(pad)).toBe(true);
    }
    expect(new Set(pads.map((pad) => pad.x)).size).toBe(1);
    expect(new Set(pads.map((pad) => pad.z)).size).toBe(3);
  });

  it('serves every lamp, marketing, dairy-cow and station pad from the dirt', () => {
    expect(LAMP_TILE_POSTS).toHaveLength(8);
    for (const id of ['marketing', 'dairy-cow']) {
      expect(PAD_TILES[id]).toBeDefined();
    }
    for (const tile of Object.values(PAD_TILES)) {
      const point = { x: tile.tx + 0.5, z: tile.tz + 0.5 };
      // Pads sit beside or off the dirt; the authored paths snap to them. The
      // farthest pad (auto-collector on the south-west pad row) is 4.3 tiles
      // from the south walk in the target map.
      expect(distanceToDirt(point)).toBeLessThanOrEqual(4.5);
      expect(isServedFromDirt(point)).toBe(true);
    }
    const state = createInitialState();
    const built = {
      ...state,
      buildings: {
        ...state.buildings,
        barnBuilt: true,
        bakery: true,
        dairy: { ...state.buildings.dairy, built: true },
      },
    };
    for (const station of [
      ...getPurchaseStations(state),
      ...getPurchaseStations(built),
    ]) {
      if (PAD_TILES[station.id]) {
        expect(isServedFromDirt({ x: station.x, z: station.z })).toBe(true);
      }
    }
    expect(PURCHASE_PAD_POSITIONS.marketing).toEqual({
      x: (PAD_TILES.marketing?.tx ?? 0) + 0.5,
      z: (PAD_TILES.marketing?.tz ?? 0) + 0.5,
    });
  });
});
