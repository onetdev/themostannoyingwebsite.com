import * as THREE from 'three';
import type { WeaselState } from '#/game';
import { FARM_LAYOUT } from '#/game/layout/positions';
import { createChickenWander } from './actors/chicken-wander';
import { createFarmWorld } from './core/world';
import {
  COOP_CHICKEN_Y,
  COOP_YARD_ROAM,
  createChicken,
} from './models/coop-model';
import { type ChickenSyncContext, syncChicken } from './sync';

function makeBird() {
  const world = createFarmWorld(null);
  const coop = FARM_LAYOUT.coops[0];
  if (!coop) {
    throw new Error('expected the coop');
  }
  // Mirror the runtime hierarchy: coop group (world position) -> body -> bird.
  const group = new THREE.Group();
  group.position.set(coop.x, 0, coop.z);
  const body = new THREE.Group();
  group.add(body);
  world.scene.add(group);
  const bird = createChicken(world, body, [0, 0]);
  return { world, bird, coop };
}

function context(
  coop: { x: number; z: number },
  overrides: Partial<ChickenSyncContext> = {},
): ChickenSyncContext {
  return {
    coopIndex: 0,
    coopX: coop.x,
    coopZ: coop.z,
    elapsed: 0,
    visibleChickens: 12,
    raid: null,
    ...overrides,
  };
}

describe('chicken sync placement', () => {
  it('keeps wandering chickens local to the coop instead of double-offsetting them', () => {
    const { world, bird, coop } = makeBird();
    const chicken = createChickenWander(0, COOP_YARD_ROAM);
    syncChicken(bird, chicken, 0, context(coop));

    expect(bird.position.x).toBeCloseTo(chicken.x, 5);
    expect(bird.position.z).toBeCloseTo(chicken.z, 5);
    expect(bird.position.x).toBeGreaterThanOrEqual(COOP_YARD_ROAM.minX);
    expect(bird.position.x).toBeLessThanOrEqual(COOP_YARD_ROAM.maxX);
    expect(bird.position.z).toBeGreaterThanOrEqual(COOP_YARD_ROAM.minZ);
    expect(bird.position.z).toBeLessThanOrEqual(COOP_YARD_ROAM.maxZ);
    world.dispose();
  });

  it('drags a grabbed hen toward the weasel burrow in coop-local space', () => {
    const { world, bird, coop } = makeBird();
    const chicken = { ...createChickenWander(0, COOP_YARD_ROAM), x: 1, z: 1 };
    const raid: WeaselState = {
      id: 1,
      x: coop.x + 0.5,
      z: coop.z + 0.5,
      facing: 0,
      phase: 'grabbing',
      targetCoop: 0,
      phaseTimer: 10,
      targetHen: 0,
      ate: false,
    };
    syncChicken(
      bird,
      chicken,
      0,
      context(coop, { raid: { weasel: raid, henIndex: 0, dragging: true } }),
    );

    expect(bird.position.x).toBeCloseTo(0.5, 5);
    expect(bird.position.z).toBeCloseTo(0.5, 5);
    expect(bird.position.y).toBeCloseTo(-0.35, 5);
    expect(bird.position.y).toBeLessThan(COOP_CHICKEN_Y);
    world.dispose();
  });
});
