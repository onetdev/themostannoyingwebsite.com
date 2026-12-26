import { isNavPointSafe } from '../../game/nav/subgrid';
import { createFishSchool, FISH_COUNT, stepFishSchool } from './fish-school';
import { getPondNavWorld, isPointInPondWater } from './pond-nav';

const DT = 0.05;

function _distanceTo(
  fish: { x: number; z: number },
  target: { x: number; z: number },
): number {
  return Math.hypot(fish.x - target.x, fish.z - target.z);
}

describe('pond fish school', () => {
  it('creates a school that stays inside the water while idling', () => {
    const school = createFishSchool();
    const world = getPondNavWorld(true);
    expect(school).toHaveLength(FISH_COUNT);
    for (let step = 0; step < 600; step += 1) {
      stepFishSchool(school, DT, true);
      for (const fish of school) {
        expect(isPointInPondWater(fish)).toBe(true);
        expect(isNavPointSafe(world, fish.x, fish.z)).toBe(true);
      }
    }
  });
});
