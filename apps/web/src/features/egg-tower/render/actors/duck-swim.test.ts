import { isNavPointSafe } from '../../game/nav/subgrid';
import {
  createDuckSwim,
  DUCK_ACCEL,
  DUCK_CRUISE_SPEED,
  DUCK_DECEL,
  type DuckSwimState,
  stepDuckSwim,
} from './duck-swim';
import {
  getPondNavWorld,
  isPointInPondWater,
  pickCrumbTargets,
} from './pond-nav';

const DT = 0.05;

function runDuck(
  steps: number,
  pierBuilt: boolean,
  initial: DuckSwimState = createDuckSwim(0),
) {
  let duck = initial;
  const frames: DuckSwimState[] = [duck];
  for (let index = 0; index < steps; index += 1) {
    duck = stepDuckSwim(duck, DT, pierBuilt, index * 0.1);
    frames.push(duck);
  }
  return { duck, frames };
}

describe('duck swim navigation', () => {
  it('stays inside the pond ellipse and clear of the pier over a long run', () => {
    for (const pierBuilt of [false, true]) {
      const world = getPondNavWorld(pierBuilt);
      const { frames } = runDuck(1500, pierBuilt);
      for (const frame of frames) {
        expect(Number.isFinite(frame.x)).toBe(true);
        expect(Number.isFinite(frame.z)).toBe(true);
        expect(isPointInPondWater({ x: frame.x, z: frame.z })).toBe(true);
        expect(isNavPointSafe(world, frame.x, frame.z)).toBe(true);
      }
    }
  });

  it('ramps speed up with accel and never exceeds cruise speed', () => {
    const { frames } = runDuck(80, false);
    let sawPositiveRamp = false;
    for (let index = 1; index < frames.length; index += 1) {
      const before = frames[index - 1];
      const after = frames[index];
      if (!before || !after) {
        continue;
      }
      expect(after.speed).toBeLessThanOrEqual(DUCK_CRUISE_SPEED + 1e-9);
      if (after.speed > before.speed) {
        sawPositiveRamp = true;
        expect(after.speed - before.speed).toBeLessThanOrEqual(
          DUCK_ACCEL * DT + 1e-9,
        );
      }
      if (after.speed < before.speed) {
        expect(before.speed - after.speed).toBeLessThanOrEqual(
          DUCK_DECEL * DT + 1e-9,
        );
      }
    }
    expect(sawPositiveRamp).toBe(true);
  });

  it('stops to rest, then picks a new direction and speeds up again', () => {
    const { frames } = runDuck(900, false);
    const restingIndex = frames.findIndex(
      (frame) => frame.dwell > 0 && frame.speed < 0.01,
    );
    expect(restingIndex).toBeGreaterThan(0);
    const afterRest = frames.slice(restingIndex + 1);
    const resumedIndex = afterRest.findIndex((frame) => frame.speed > 0.05);
    expect(resumedIndex).toBeGreaterThanOrEqual(0);
    // Rest must last at least one frame before the next leg starts.
    const restFrames = frames.filter(
      (frame) => frame.dwell > 0 && frame.speed === 0,
    );
    expect(restFrames.length).toBeGreaterThan(0);
  });

  it('is deterministic for a fixed seed and turn seed sequence', () => {
    const first = runDuck(300, true);
    const second = runDuck(300, true);
    expect(second.frames).toEqual(first.frames);
  });

  it('snaps out of the pier footprint when the pier is built under it', () => {
    const insidePier: DuckSwimState = {
      ...createDuckSwim(0),
      x: 7.2,
      z: 18.5,
      speed: 0.4,
      path: [],
    };
    const next = stepDuckSwim(insidePier, DT, true, 1);
    const world = getPondNavWorld(true);
    expect(isNavPointSafe(world, next.x, next.z)).toBe(true);
  });

  it('picks crumb targets in open water east of the pier end', () => {
    const origin = { x: 7.5, z: 18.5 };
    const world = getPondNavWorld(true);
    const targets = pickCrumbTargets(origin, 6, 42);
    expect(targets).toHaveLength(6);
    for (const target of targets) {
      expect(target.x).toBeGreaterThan(origin.x);
      expect(isPointInPondWater(target)).toBe(true);
      expect(isNavPointSafe(world, target.x, target.z)).toBe(true);
    }
    expect(pickCrumbTargets(origin, 6, 42)).toEqual(targets);
  });
});
