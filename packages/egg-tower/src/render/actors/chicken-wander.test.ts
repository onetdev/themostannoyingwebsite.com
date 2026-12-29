import { COOP_HOUSE_LOCAL_BOX, COOP_YARD_ROAM } from '#/game/layout/positions';
import {
  CHICKEN_BODY_RADIUS,
  CHICKEN_FENCE_MARGIN,
  deriveCoopYardObstacles,
  getChickenNavWorld,
  isChickenPointSafe,
} from './chicken-nav';
import {
  type ChickenRoamBounds,
  createChickenWander,
  stepChickenWander,
} from './chicken-wander';

/** 8×6 expanded yard matching the layout targets; local to coop center. */
const EXPANDED_YARD: ChickenRoamBounds = {
  minX: -3.5 + CHICKEN_FENCE_MARGIN,
  maxX: 3.5 - CHICKEN_FENCE_MARGIN,
  minZ: -3 + CHICKEN_FENCE_MARGIN,
  maxZ: 3 - CHICKEN_FENCE_MARGIN,
};

function assertInsideYard(
  x: number,
  z: number,
  bounds: ChickenRoamBounds = COOP_YARD_ROAM,
): void {
  expect(Number.isFinite(x)).toBe(true);
  expect(Number.isFinite(z)).toBe(true);
  expect(x).toBeGreaterThanOrEqual(bounds.minX);
  expect(x).toBeLessThanOrEqual(bounds.maxX);
  expect(z).toBeGreaterThanOrEqual(bounds.minZ);
  expect(z).toBeLessThanOrEqual(bounds.maxZ);
}

function assertClearOfObstacles(
  x: number,
  z: number,
  bounds: ChickenRoamBounds = COOP_YARD_ROAM,
): void {
  const obstacles = deriveCoopYardObstacles(bounds);
  expect(isChickenPointSafe(getChickenNavWorld(bounds), x, z)).toBe(true);
  for (const obstacle of obstacles) {
    const overlaps =
      x > obstacle.minX - CHICKEN_BODY_RADIUS &&
      x < obstacle.maxX + CHICKEN_BODY_RADIUS &&
      z > obstacle.minZ - CHICKEN_BODY_RADIUS &&
      z < obstacle.maxZ + CHICKEN_BODY_RADIUS;
    expect(overlaps).toBe(false);
  }
}

function runChicken(index: number, bounds: ChickenRoamBounds, steps: number) {
  let chicken = createChickenWander(index, bounds);
  const positions = [{ x: chicken.x, z: chicken.z }];
  const targets = [{ x: chicken.targetX, z: chicken.targetZ }];
  for (let step = 0; step < steps; step += 1) {
    chicken = stepChickenWander(chicken, 0.05, bounds, step * 0.1);
    assertInsideYard(chicken.x, chicken.z, bounds);
    assertClearOfObstacles(chicken.x, chicken.z, bounds);
    positions.push({ x: chicken.x, z: chicken.z });
    targets.push({ x: chicken.targetX, z: chicken.targetZ });
  }
  return { chicken, positions, targets };
}

function measureTravel(positions: readonly { x: number; z: number }[]): {
  travel: number;
  reversals: number;
} {
  let travel = 0;
  let reversals = 0;
  for (let index = 2; index < positions.length; index += 1) {
    const before = positions[index - 2];
    const previous = positions[index - 1];
    const current = positions[index];
    if (!before || !previous || !current) {
      continue;
    }
    const pdx = previous.x - before.x;
    const pdz = previous.z - before.z;
    const dx = current.x - previous.x;
    const dz = current.z - previous.z;
    travel += Math.hypot(dx, dz);
    const stepLength = Math.hypot(dx, dz);
    const previousLength = Math.hypot(pdx, pdz);
    if (stepLength > 0.005 && previousLength > 0.005) {
      if (pdx * dx + pdz * dz < 0) {
        reversals += 1;
      }
    }
  }
  return { travel, reversals };
}

describe('chicken pathfinding wander', () => {
  it('keeps its heading aligned with forward movement', () => {
    const start = createChickenWander(0, COOP_YARD_ROAM);
    const next = stepChickenWander(start, 0.1, COOP_YARD_ROAM, 1);
    const dx = next.x - start.x;
    const dz = next.z - start.z;
    const distance = Math.hypot(dx, dz);
    expect(Number.isFinite(distance)).toBe(true);
    if (distance > 0.001) {
      expect(dx / distance).toBeCloseTo(Math.sin(next.heading), 2);
      expect(dz / distance).toBeCloseTo(Math.cos(next.heading), 2);
    }
  });

  it('stays inside the coop yard and clear of obstacles over a long run', () => {
    for (const bounds of [COOP_YARD_ROAM, EXPANDED_YARD]) {
      for (let index = 0; index < 6; index += 1) {
        runChicken(index, bounds, 600);
      }
    }
  });

  it('derives hen house, ramp, nest boxes and trough obstacles', () => {
    const obstacles = deriveCoopYardObstacles(EXPANDED_YARD);
    const ids = obstacles.map((obstacle) => obstacle.id).sort();
    expect(ids).toEqual(['hen-house', 'nest-boxes', 'ramp', 'trough']);
    const henHouse = obstacles.find((obstacle) => obstacle.id === 'hen-house');
    // The hen house is the shared authored 3×3 box, not a roam-bound inset.
    expect(henHouse).toEqual({
      id: 'hen-house',
      minX: COOP_HOUSE_LOCAL_BOX.minX,
      maxX: COOP_HOUSE_LOCAL_BOX.maxX,
      minZ: COOP_HOUSE_LOCAL_BOX.minZ,
      maxZ: COOP_HOUSE_LOCAL_BOX.maxZ,
    });
    expect(obstacles).toHaveLength(4);
    for (const obstacle of obstacles) {
      expect(obstacle.maxX).toBeGreaterThan(obstacle.minX);
      expect(obstacle.maxZ).toBeGreaterThan(obstacle.minZ);
    }
  });

  it('never spawns a chicken inside the hen house, ramp, trough or fence', () => {
    for (const bounds of [COOP_YARD_ROAM, EXPANDED_YARD]) {
      for (let index = 0; index < 12; index += 1) {
        const chicken = createChickenWander(index, bounds);
        assertInsideYard(chicken.x, chicken.z, bounds);
        assertClearOfObstacles(chicken.x, chicken.z, bounds);
      }
    }
  });

  it('reaches waypoints and replans to new targets', () => {
    const { positions, targets } = runChicken(2, EXPANDED_YARD, 800);
    const start = positions[0];
    const distances = positions.map((point) =>
      start ? Math.hypot(point.x - start.x, point.z - start.z) : 0,
    );
    expect(Math.max(...distances)).toBeGreaterThan(1);
    const distinctTargets = new Set(
      targets.map((target) => `${target.x.toFixed(3)},${target.z.toFixed(3)}`),
    );
    expect(distinctTargets.size).toBeGreaterThan(2);
  });

  it('is deterministic for the same seed and tick sequence', () => {
    const first = runChicken(3, EXPANDED_YARD, 300).positions;
    const second = runChicken(3, EXPANDED_YARD, 300).positions;
    expect(second).toEqual(first);
  });

  it('spreads different chicken indices across the yard', () => {
    const spawns = Array.from({ length: 8 }, (_, index) =>
      createChickenWander(index, EXPANDED_YARD),
    );
    const unique = new Set(
      spawns.map(
        (chicken) => `${chicken.x.toFixed(3)},${chicken.z.toFixed(3)}`,
      ),
    );
    expect(unique.size).toBeGreaterThanOrEqual(6);
    const meanX =
      spawns.reduce((sum, chicken) => sum + chicken.x, 0) / spawns.length;
    const meanZ =
      spawns.reduce((sum, chicken) => sum + chicken.z, 0) / spawns.length;
    const spread = spawns.reduce(
      (sum, chicken) => sum + Math.hypot(chicken.x - meanX, chicken.z - meanZ),
      0,
    );
    expect(spread).toBeGreaterThan(2);
  });

  it('does not produce NaN from bad dt or turn seeds', () => {
    let chicken = createChickenWander(1, EXPANDED_YARD);
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, -1, 0]) {
      const next = stepChickenWander(chicken, bad, EXPANDED_YARD, bad);
      expect(Number.isFinite(next.x)).toBe(true);
      expect(Number.isFinite(next.z)).toBe(true);
      expect(Number.isFinite(next.heading)).toBe(true);
      expect(Number.isFinite(next.turnTimer)).toBe(true);
    }
    chicken = stepChickenWander(chicken, 0.05, EXPANDED_YARD, 1);
    expect(Number.isFinite(chicken.x)).toBe(true);
    expect(Number.isFinite(chicken.z)).toBe(true);
    expect(Number.isFinite(chicken.heading)).toBe(true);
  });

  it('recovers a chicken that starts out of bounds or inside an obstacle', () => {
    const spawn = createChickenWander(0, EXPANDED_YARD);
    const obstacles = deriveCoopYardObstacles(EXPANDED_YARD);
    const henHouse = obstacles[0];
    expect(henHouse).toBeDefined();
    const insideHenHouse = {
      ...spawn,
      x: henHouse?.minX ?? EXPANDED_YARD.minX,
      z: henHouse?.minZ ?? EXPANDED_YARD.minZ,
    };
    const recovered = stepChickenWander(insideHenHouse, 0.05, EXPANDED_YARD, 1);
    assertInsideYard(recovered.x, recovered.z, EXPANDED_YARD);
    assertClearOfObstacles(recovered.x, recovered.z, EXPANDED_YARD);
  });

  it('moves through the yard without jittering back and forth in place', () => {
    const { positions } = runChicken(4, EXPANDED_YARD, 1200);
    const { travel, reversals } = measureTravel(positions);
    // A 60 second run at ~0.5 units/s should cover real ground and only
    // reverse when turning at route corners/targets, not every frame.
    expect(travel).toBeGreaterThan(4);
    expect(travel).toBeLessThan(40);
    expect(reversals).toBeLessThan(30);
  });

  it('avatars only occupy reachable connected cells', () => {
    const bounds = EXPANDED_YARD;
    const world = getChickenNavWorld(bounds);
    const starts = Array.from({ length: 5 }, (_, index) =>
      createChickenWander(index, bounds),
    );
    for (const start of starts) {
      expect(isChickenPointSafe(world, start.x, start.z)).toBe(true);
      if (start.path.length > 0) {
        let last = { x: start.x, z: start.z };
        for (const waypoint of start.path) {
          expect(isChickenPointSafe(world, waypoint.x, waypoint.z)).toBe(true);
          last = waypoint;
        }
        expect(last).toBeDefined();
      }
    }
  });
});
