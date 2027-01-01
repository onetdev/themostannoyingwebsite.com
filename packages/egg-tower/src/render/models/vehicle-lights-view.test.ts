import * as THREE from 'three';
import {
  createVehicleLights,
  type VehicleLamp,
} from '#/render/core/vehicle-lights';
import { createFarmWorld } from '#/render/core/world';
import {
  createVehicleLightView,
  syncVehicleLightBob,
  syncVehicleLightView,
  type VehicleLightView,
} from './vehicle-lights-view';

interface Fixture {
  world: ReturnType<typeof createFarmWorld>;
  parent: THREE.Group;
  view: VehicleLightView;
  lights: ReturnType<typeof createVehicleLights>;
  lamps: VehicleLamp[];
  headDay: THREE.Material;
  tailDay: THREE.Material;
}

function createFixture(forward: readonly [number, number]): Fixture {
  const world = createFarmWorld(null);
  const parent = new THREE.Group();
  world.scene.add(parent);
  const lights = createVehicleLights();
  const headDay = world.materials.headlight;
  const tailDay = world.materials.taillight;
  const headlamps = [
    new THREE.Mesh(world.geometries.box, headDay),
    new THREE.Mesh(world.geometries.box, headDay),
  ];
  const taillamps = [
    new THREE.Mesh(world.geometries.box, tailDay),
    new THREE.Mesh(world.geometries.box, tailDay),
  ];
  for (const mesh of [...headlamps, ...taillamps]) {
    parent.add(mesh);
  }
  const view = createVehicleLightView(world, parent, lights, {
    headlamps,
    taillamps,
    headPositions: [
      [0.8, 0.38, 0.26],
      [0.8, 0.38, -0.26],
    ],
    tailPositions: [
      [-0.8, 0.38, 0.26],
      [-0.8, 0.38, -0.26],
    ],
    forward,
    bodyHalfWidth: 0.4,
  });
  const lamps: VehicleLamp[] = [...headlamps, ...taillamps].map((mesh) => ({
    mesh,
    day: mesh.material as THREE.Material,
    night: mesh.material === headDay ? lights.headLit : lights.tailLit,
  }));
  return { world, parent, view, lights, lamps, headDay, tailDay };
}

/** World-space bounds of a mesh's vertex cloud. */
function meshBounds(mesh: THREE.Mesh) {
  mesh.updateMatrixWorld(true);
  const position = mesh.geometry.getAttribute('position');
  const point = new THREE.Vector3();
  const min = new THREE.Vector3(
    Number.POSITIVE_INFINITY,
    Number.POSITIVE_INFINITY,
    Number.POSITIVE_INFINITY,
  );
  const max = new THREE.Vector3(
    Number.NEGATIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  );
  for (let i = 0; i < position.count; i += 1) {
    point
      .set(position.getX(i), position.getY(i), position.getZ(i))
      .applyMatrix4(mesh.matrixWorld);
    min.min(point);
    max.max(point);
  }
  return { min, max };
}

describe('vehicle light rig', () => {
  it('hides glows and both pools in daylight', () => {
    const { world, view, lights, lamps, headDay } = createFixture([1, 0]);
    syncVehicleLightView(view, lights, 0);
    expect(view.glowGroup.visible).toBe(false);
    expect(view.pool.visible).toBe(false);
    expect(view.tailPool.visible).toBe(false);
    expect(lamps[0]?.mesh.material).toBe(headDay);
    expect(view.glowGroup.children).toHaveLength(4);
    world.dispose();
  });

  it('swaps the lamps and shows the head and tail pools at night', () => {
    const { world, view, lights, lamps } = createFixture([1, 0]);
    syncVehicleLightView(view, lights, 1);
    expect(view.glowGroup.visible).toBe(true);
    expect(view.pool.visible).toBe(true);
    expect(view.tailPool.visible).toBe(true);
    expect(lamps[0]?.mesh.material).toBe(lights.headLit);
    expect(lamps[2]?.mesh.material).toBe(lights.tailLit);
    expect(lights.headGlow.opacity).toBeGreaterThan(0);
    expect(lights.beam.opacity).toBeGreaterThan(0);
    // The tail pool is much dimmer than the headlight pool.
    expect(lights.tailBeam.opacity).toBeGreaterThan(0);
    expect(lights.tailBeam.opacity).toBeLessThan(lights.beam.opacity * 0.4);
    world.dispose();
  });

  it('lights the surfaces, fading to zero at the tail pool rim and fan edges', () => {
    const { world, view, lights } = createFixture([1, 0]);
    syncVehicleLightView(view, lights, 1);
    const tailColor = view.tailPool.geometry.getAttribute('color');
    // Tail pool: centre fully lit, outermost ring at zero.
    expect(tailColor.getX(0)).toBe(1);
    expect(tailColor.getX(tailColor.count - 1)).toBe(0);
    // Headlight fan: bright at the bumper apex, dimmer at the far cutoff,
    // and edges dimmer than the centreline. Vertex colors stay in 0..1.
    const fanColor = view.pool.geometry.getAttribute('color');
    const fanPosition = view.pool.geometry.getAttribute('position');
    expect(fanColor.getX(0)).toBe(1);
    let brightest = 0;
    let dimmest = Number.POSITIVE_INFINITY;
    for (let i = 0; i < fanColor.count; i += 1) {
      const value = fanColor.getX(i);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
      brightest = Math.max(brightest, value);
      dimmest = Math.min(dimmest, value);
    }
    expect(brightest).toBe(1);
    expect(dimmest).toBeLessThan(0.3);
    // The far cutoff is dimmer than the apex.
    const farRingStart = fanPosition.count - (10 + 1) * 6;
    expect(fanColor.getX(farRingStart)).toBeLessThan(0.4);
    // Non-indexed geometry for crisp facets.
    expect(view.pool.geometry.getIndex()).toBeNull();
    world.dispose();
  });

  it('projects a fan ahead of the bumper and the smaller tail pool behind', () => {
    const { world, view, lights } = createFixture([1, 0]);
    syncVehicleLightView(view, lights, 1);

    // Both projections lie flat on the road plane.
    for (const pool of [view.pool, view.tailPool]) {
      const bounds = meshBounds(pool);
      expect(bounds.min.y).toBeCloseTo(0.035, 5);
      expect(bounds.max.y).toBeCloseTo(0.035, 5);
    }

    // The fan starts just ahead of the lamps along +X and opens forward.
    expect(view.pool.position.x).toBeCloseTo(0.8 + 0.15, 5);
    expect(view.pool.position.y).toBeCloseTo(0.035, 5);
    expect(view.pool.position.z).toBeCloseTo(0, 5);
    const headBounds = meshBounds(view.pool);
    const lateral = headBounds.max.z - headBounds.min.z;
    const longitudinal = headBounds.max.x - headBounds.min.x;
    expect(longitudinal).toBeGreaterThan(2);
    // Wedge: wider than the car body at the near end (not a pointy apex),
    // widest around the shoulder, and clearly a fan (width < length).
    const position = view.pool.geometry.getAttribute('position');
    // Local geometry: +Z is forward, X is lateral. Take the first ring
    // (smallest positive forward distance) and measure its half-width.
    const nearRingHalfWidth = (() => {
      let minForward = Number.POSITIVE_INFINITY;
      for (let i = 0; i < position.count; i += 1) {
        const forward = position.getZ(i);
        if (forward > 1e-4) {
          minForward = Math.min(minForward, forward);
        }
      }
      let half = 0;
      for (let i = 0; i < position.count; i += 1) {
        if (Math.abs(position.getZ(i) - minForward) < 1e-4) {
          half = Math.max(half, Math.abs(position.getX(i)));
        }
      }
      return half;
    })();
    // Near end spans almost the full body width (0.4 half-width here).
    expect(nearRingHalfWidth).toBeGreaterThan(0.34);
    expect(nearRingHalfWidth).toBeLessThan(0.6);
    expect(lateral).toBeLessThan(longitudinal);
    expect(lateral).toBeGreaterThan(1.5);
    // Apex edge vertices sit near the base of the fan.
    expect(headBounds.min.x).toBeCloseTo(0.95, 2);

    // Tail pool sits behind the tail lamps (-X) and is smaller than the fan.
    expect(view.tailPool.position.x).toBeCloseTo(-0.8 - 0.55, 5);
    expect(view.tailPool.position.y).toBeCloseTo(0.035, 5);
    expect(view.tailPool.position.z).toBeCloseTo(0, 5);
    const tailBounds = meshBounds(view.tailPool);
    // Its lit centre is at the pool origin (local -Z is length, local -X is
    // width, so the longer tail axis runs across the car's width).
    expect(tailBounds.max.x - tailBounds.min.x).toBeLessThan(longitudinal);
    expect(tailBounds.max.z - tailBounds.min.z).toBeLessThan(lateral);
    world.dispose();
  });

  it('points the fan and tail pool along the truck forward axis (+Z)', () => {
    const { world, view, lights } = createFixture([0, 1]);
    syncVehicleLightView(view, lights, 1);
    expect(view.pool.position.z).toBeCloseTo(0.15, 5);
    expect(view.pool.position.x).toBeCloseTo(0.8, 5);
    expect(view.tailPool.position.z).toBeCloseTo(-0.55, 5);
    // Fixture rear lamps sit at x = -0.8; the pool is behind them along -Z.
    expect(view.tailPool.position.x).toBeCloseTo(-0.8, 5);
    const bounds = meshBounds(view.pool);
    expect(bounds.max.z).toBeGreaterThan(2);
    world.dispose();
  });

  it('carries the lights with the chassis bop', () => {
    const { world, view, lights } = createFixture([1, 0]);
    syncVehicleLightView(view, lights, 1);
    const poolY = view.pool.position.y;
    const tailY = view.tailPool.position.y;

    syncVehicleLightBob(view, 0.02);
    expect(view.pool.position.y).toBeCloseTo(poolY + 0.02, 5);
    expect(view.tailPool.position.y).toBeCloseTo(tailY + 0.02, 5);
    expect(view.glowGroup.position.y).toBeCloseTo(0.02, 5);

    syncVehicleLightBob(view, -0.01);
    expect(view.pool.position.y).toBeCloseTo(poolY - 0.01, 5);
    expect(view.glowGroup.position.y).toBeCloseTo(-0.01, 5);
    world.dispose();
  });
});
