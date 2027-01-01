import { createInitialState } from '#/game/sim/create-state';
import { createFarmWorld } from '#/render/core/world';
import { createTraffic, syncTraffic } from './traffic';

describe('ambient traffic view', () => {
  it('syncs positions, scale and night lights from the simulated cars', () => {
    const world = createFarmWorld(null);
    const traffic = createTraffic(world, () => 0.4);
    const state = createInitialState();
    state.traffic.cars.forEach((car) => {
      car.x = 0;
      car.direction = 1;
    });

    syncTraffic(world, traffic, state, 0);
    for (const car of traffic.cars) {
      expect(car.root.visible).toBe(true);
      // Centre of the road: fully scaled in, day lamps use the toon palette.
      expect(car.root.scale.x).toBe(1);
      expect(car.lights.glowGroup.visible).toBe(false);
      expect(car.lights.pool.visible).toBe(false);
      expect(car.lights.tailPool.visible).toBe(false);
      expect(car.lights.lamps[0]?.mesh.material).toBe(
        world.materials.headlightOff,
      );
    }

    syncTraffic(world, traffic, state, 1);
    for (const car of traffic.cars) {
      expect(car.lights.glowGroup.visible).toBe(true);
      expect(car.lights.pool.visible).toBe(true);
      expect(car.lights.tailPool.visible).toBe(true);
      expect(car.lights.lamps[0]?.mesh.material).toBe(traffic.lights.headLit);
      // Head pool projects out in front of the car (+X), tail pool behind.
      expect(car.lights.pool.position.x).toBeGreaterThan(0);
      expect(car.lights.tailPool.position.x).toBeLessThan(0);
    }
    world.dispose();
  });

  it('hides cars with no simulated state and shrinks them at the road edge', () => {
    const world = createFarmWorld(null);
    const traffic = createTraffic(world, () => 0.4);
    const state = createInitialState();
    // First car sits right at the west edge -> zero scale; second has no state.
    state.traffic.cars[0] = {
      ...state.traffic.cars[0],
      x: -17 + 0.85,
      delay: 0,
    };
    state.traffic.cars = state.traffic.cars.slice(0, 1);

    syncTraffic(world, traffic, state, 0);
    expect(traffic.cars[0]?.root.visible).toBe(false);
    expect(traffic.cars[0]?.root.scale.x).toBe(0);
    expect(traffic.cars[1]?.root.visible).toBe(false);
    world.dispose();
  });

  it('bobs each car chassis subtly and out of phase with the others', () => {
    const world = createFarmWorld(null);
    const traffic = createTraffic(world, () => 0.4);
    const state = createInitialState();
    state.traffic.cars.forEach((car) => {
      car.x = 0;
      car.direction = 1;
    });
    state.elapsed = 1.25;

    syncTraffic(world, traffic, state, 0);
    const ys = traffic.cars.map((car) => car.body.position.y);
    // Every car bobs a little, and neighbours are not in lockstep.
    for (const y of ys) {
      expect(Math.abs(y)).toBeGreaterThan(0);
      expect(Math.abs(y)).toBeLessThan(0.03);
    }
    expect(new Set(ys.map((y) => y.toFixed(3))).size).toBeGreaterThan(1);

    // The wheels stay grounded; only the chassis group bobs.
    for (const car of traffic.cars) {
      expect(car.wheels.every((wheel) => wheel.position.y < 0.2)).toBe(true);
    }
    world.dispose();
  });
});
