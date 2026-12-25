import { isNavPointSafe } from '../../game/nav/subgrid';
import {
  convergeFishOnFeed,
  createFishSchool,
  FISH_COUNT,
  stepFishSchool,
} from './fish-school';
import {
  getPondNavWorld,
  isPointInPondWater,
  pickCrumbTargets,
} from './pond-nav';

const DT = 0.05;

function distanceTo(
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

  it('converges on crumb impact points and then returns to idle milling', () => {
    const school = createFishSchool();
    const origin = { x: 7.5, z: 18.5 };
    const targets = pickCrumbTargets(origin, school.length, 7);
    const closestTargetDistance = () =>
      school.reduce((total, fish) => {
        const nearest = Math.min(
          ...targets.map((target) => distanceTo(fish, target)),
        );
        return total + nearest;
      }, 0);
    const before = closestTargetDistance();
    convergeFishOnFeed(school, targets);
    for (const fish of school) {
      expect(fish.mill).toBeGreaterThan(0);
    }
    for (let step = 0; step < 60; step += 1) {
      stepFishSchool(school, DT, true);
    }
    // The school darts toward the splashes rather than drifting around home.
    expect(closestTargetDistance()).toBeLessThan(before);
    // Mill timer eventually expires and fish return to idle legs.
    for (let step = 0; step < 200; step += 1) {
      stepFishSchool(school, DT, true);
    }
    expect(school.every((fish) => fish.mill === 0)).toBe(true);
  });
});
