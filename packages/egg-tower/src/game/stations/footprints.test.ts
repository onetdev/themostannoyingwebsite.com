import { TILE_PLACEMENTS, tileRectCenter } from '#/game';
import { getDairyPadPosition } from '#/game/derived-stats';
import { createInitialState } from '#/game/sim/create-state';
import { withBarn } from '#/game/test-helpers';
import {
  getPurchaseStations,
  PURCHASE_PAD_POSITIONS,
} from '../station-registry';
import { BUILDING_PLOT_STATION_KINDS, getStationFootprint } from './positions';

describe('station footprints', () => {
  it('derives every building plot footprint from its authored tile rect', () => {
    const expectations = {
      'barn-plot': TILE_PLACEMENTS.barn,
      'chicken-area': TILE_PLACEMENTS.chickenArea,
      'cattle-area': TILE_PLACEMENTS.cattleArea,
      bakery: TILE_PLACEMENTS.bakery,
      'cold-cellar': TILE_PLACEMENTS.coldCellar,
      'data-center': TILE_PLACEMENTS.datacenter,
      pier: TILE_PLACEMENTS.pier,
    } as const;
    for (const kind of BUILDING_PLOT_STATION_KINDS) {
      const footprint = getStationFootprint(kind);
      expect(footprint).not.toBeNull();
      if (kind in expectations) {
        const rect = expectations[kind as keyof typeof expectations];
        expect(footprint).toEqual({
          ...tileRectCenter(rect),
          width: rect.tw,
          depth: rect.td,
        });
      } else {
        // The well and dog house are 1×1 pad-tile plots.
        expect(footprint).toMatchObject({ width: 1, depth: 1 });
      }
    }
  });

  it('leaves non-plot stations without a footprint', () => {
    for (const kind of [
      'upgrade',
      'egg-storage',
      'automation',
      'marketing',
      'lamp',
      'cow',
      'duck',
      'fish',
      'request-truck',
      'scythe',
      'silo',
      'data-center-block',
    ] as const) {
      expect(getStationFootprint(kind)).toBeNull();
    }
  });

  it('places the cattle area plot on the yard centre rather than a storage pad', () => {
    const yard = tileRectCenter(TILE_PLACEMENTS.cattleArea);
    expect(getDairyPadPosition()).toEqual(yard);
    const state = withBarn(createInitialState());
    const station = getPurchaseStations(state).find(
      (entry) => entry.id === 'cattle-area',
    );
    expect(station).toMatchObject({
      x: yard.x,
      z: yard.z,
      width: TILE_PLACEMENTS.cattleArea.tw,
      depth: TILE_PLACEMENTS.cattleArea.td,
    });
  });

  it('keeps the shared pad position registry on the plot centre', () => {
    for (const kind of BUILDING_PLOT_STATION_KINDS) {
      const footprint = getStationFootprint(kind);
      expect(footprint).not.toBeNull();
      expect(PURCHASE_PAD_POSITIONS[kind]).toEqual({
        x: footprint?.x,
        z: footprint?.z,
      });
    }
  });
});
