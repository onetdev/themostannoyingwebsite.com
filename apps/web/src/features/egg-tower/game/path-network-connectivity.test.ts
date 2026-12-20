import { FARM_LAYOUT, getCoopFrontPoint, STATION_POINTS } from './config';
import { arePathsConnected, FARM_PATH_PATCHES } from './layout/path-network';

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

  it('touches the kitchen window, stand and every coop front', () => {
    expect(patchAt(STATION_POINTS.kitchen)).toBe(true);
    expect(
      patchAt({ x: FARM_LAYOUT.market.x, z: FARM_LAYOUT.market.z - 2 }),
    ).toBe(true);
    for (const coop of FARM_LAYOUT.coops) {
      const front = getCoopFrontPoint(coop);
      // A path runs just in front of the yard gates.
      expect(
        FARM_PATH_PATCHES.some(
          (patch) =>
            Math.abs(front.x - patch.x) <= patch.width / 2 + 0.8 &&
            Math.abs(front.z - 0.3 - patch.z) <= patch.depth / 2 + 0.3,
        ),
      ).toBe(true);
    }
  });
});
