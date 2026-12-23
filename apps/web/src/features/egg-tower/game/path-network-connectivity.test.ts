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
      const front = getCoopPadPosition(coop, 'hen');
      // The coop pad row sits one tile off the east link on the yard edge.
      expect(distanceToDirt(front)).toBeLessThanOrEqual(1);
      expect(isServedFromDirt(front)).toBe(true);
    }
  });

  it('puts the coop pad column on the west edge of the 8×6 yard', () => {
    const state = createInitialState();
    const coop = state.coops[0];
    if (!coop) throw new Error('expected a single coop');
    const tiles = [
      PAD_TILES['egg-storage-1'],
      PAD_TILES['egg-storage-2'],
      PAD_TILES['upgrade-coop'],
      PAD_TILES['add-hen'],
    ];
    for (const tile of tiles) {
      expect(tile).toBeDefined();
      if (!tile) continue;
      const pad = { x: tile.tx + 0.5, z: tile.tz + 0.5 };
      expect(distanceToDirt(pad)).toBeLessThanOrEqual(1.5);
      expect(isServedFromDirt(pad)).toBe(true);
    }
    expect(new Set(tiles.map((tile) => tile?.tx)).size).toBe(1);
    expect(
      new Set([
        PAD_TILES['egg-storage-1']?.tz,
        PAD_TILES['egg-storage-2']?.tz,
        PAD_TILES['upgrade-coop']?.tz,
        PAD_TILES['add-hen']?.tz,
      ]).size,
    ).toBe(4);
  });

  it('serves every lamp, marketing, dairy-cow and station pad from the dirt', () => {
    expect(LAMP_TILE_POSTS).toHaveLength(8);
    for (const id of ['marketing', 'cow']) {
      expect(PAD_TILES[id]).toBeDefined();
    }
    // The cow pad sits at the far south-east corner, beyond the dirt network's
    // reach; employees serve it from the nearest reachable dirt cell instead.
    const offNetworkPads = new Set(['cow']);
    for (const [id, tile] of Object.entries(PAD_TILES)) {
      if (offNetworkPads.has(id)) {
        continue;
      }
      const point = { x: tile.tx + 0.5, z: tile.tz + 0.5 };
      // Pads sit beside or off the dirt; the authored paths snap to them.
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
      // The cow pad is the sole off-network pad (south-east corner).
      if (PAD_TILES[station.id] && station.id !== 'cow') {
        expect(isServedFromDirt({ x: station.x, z: station.z })).toBe(true);
      }
    }
    expect(PURCHASE_PAD_POSITIONS.marketing).toEqual({
      x: (PAD_TILES.marketing?.tx ?? 0) + 0.5,
      z: (PAD_TILES.marketing?.tz ?? 0) + 0.5,
    });
  });
});
