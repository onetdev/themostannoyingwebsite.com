import { FARM_LAYOUT, STATION_POINTS } from './config';
import { arePathsConnected, FARM_PATH_PATCHES } from './layout/path-network';
import { LAMP_TILE_POSTS, PAD_TILES } from './layout/tile-map';
import { createInitialState } from './sim/simulation';
import {
  getCoopPadPosition,
  getPurchaseStations,
  PURCHASE_PAD_POSITIONS,
} from './stations';

function patchAt(point: { x: number; z: number }): boolean {
  return FARM_PATH_PATCHES.some(
    (patch) =>
      Math.abs(point.x - patch.x) <= patch.width / 2 &&
      Math.abs(point.z - patch.z) <= patch.depth / 2,
  );
}

describe('farm path network', () => {
  it('connects every dirt patch into one continuous network', () => {
    expect(FARM_PATH_PATCHES.length).toBeGreaterThan(5);
    expect(arePathsConnected(FARM_PATH_PATCHES)).toBe(true);
  });

  it('touches the kitchen window, stand and the single coop front', () => {
    expect(patchAt(STATION_POINTS.kitchen)).toBe(true);
    expect(
      patchAt({ x: FARM_LAYOUT.market.x, z: FARM_LAYOUT.market.z - 2 }),
    ).toBe(true);
    expect(FARM_LAYOUT.coops).toHaveLength(1);
    for (const coop of FARM_LAYOUT.coops) {
      const front = getCoopPadPosition(coop, 'quota');
      // A path runs just in front of the yard pad row.
      expect(
        FARM_PATH_PATCHES.some(
          (patch) =>
            Math.abs(front.x - patch.x) <= patch.width / 2 + 0.8 &&
            Math.abs(front.z - 0.3 - patch.z) <= patch.depth / 2 + 0.3,
        ),
      ).toBe(true);
    }
  });

  it('puts the three coop pads on the south edge of the 7×6 yard and on dirt', () => {
    const state = createInitialState();
    const coop = state.coops[0];
    if (!coop) throw new Error('expected a single coop');
    const pads = (['hen', 'quota', 'storage'] as const).map((kind) =>
      getCoopPadPosition(coop, kind),
    );
    expect(new Set(pads.map((pad) => `${pad.x},${pad.z}`)).size).toBe(3);
    for (const pad of pads) {
      // Centered along the yard's south edge just outside the fenced yard.
      expect(pad.z).toBeCloseTo(coop.z + 3 + 0.5, 5);
      expect(patchAt(pad)).toBe(true);
    }
    expect(pads[0]?.x).toBeLessThan(pads[1]?.x ?? 0);
    expect(pads[1]?.x).toBeLessThan(pads[2]?.x ?? 0);
  });

  it('puts every lamp, marketing, dairy-cow and station pad on the dirt network', () => {
    expect(LAMP_TILE_POSTS).toHaveLength(8);
    for (const id of ['marketing', 'dairy-cow']) {
      expect(PAD_TILES[id]).toBeDefined();
    }
    const points = Object.values(PAD_TILES).map((tile) => ({
      x: tile.tx + 0.5,
      z: tile.tz + 0.5,
    }));
    for (const point of points) {
      expect(patchAt(point)).toBe(true);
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
        expect(patchAt({ x: station.x, z: station.z })).toBe(true);
      }
    }
    expect(PURCHASE_PAD_POSITIONS.marketing).toEqual({
      x: (PAD_TILES.marketing?.tx ?? 0) + 0.5,
      z: (PAD_TILES.marketing?.tz ?? 0) + 0.5,
    });
  });
});
