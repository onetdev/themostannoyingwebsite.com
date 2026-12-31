import * as THREE from 'three';
import {
  createVehicleLights,
  type VehicleLamp,
} from '#/render/core/vehicle-lights';
import { createFarmWorld } from '#/render/core/world';
import {
  createVehicleLightView,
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
  it('hides glows, cones and the pool in daylight', () => {
    const { world, view, lights, lamps, headDay } = createFixture([1, 0]);
    syncVehicleLightView(view, lights, 0);
    expect(view.glowGroup.visible).toBe(false);
    expect(view.beams.every((beam) => !beam.visible)).toBe(true);
    expect(view.pool.visible).toBe(false);
    expect(lamps[0]?.mesh.material).toBe(headDay);
    expect(view.glowGroup.children).toHaveLength(4);
    world.dispose();
  });

  it('projects two faint cones from the headlamps at night', () => {
    const { world, view, lights, lamps } = createFixture([1, 0]);
    syncVehicleLightView(view, lights, 1);
    expect(view.glowGroup.visible).toBe(true);
    expect(view.beams).toHaveLength(2);
    expect(view.beams.every((beam) => beam.visible)).toBe(true);
    expect(lamps[0]?.mesh.material).toBe(lights.headLit);
    expect(lamps[2]?.mesh.material).toBe(lights.tailLit);
    expect(lights.headGlow.opacity).toBeGreaterThan(0);
    expect(lights.beam.opacity).toBeGreaterThan(0);

    // Each cone mesh is anchored at its headlamp, not on the road below it.
    for (const [index, beam] of view.beams.entries()) {
      expect(beam.position.x).toBeCloseTo(0.8, 5);
      expect(beam.position.y).toBeCloseTo(0.38, 5);
      expect(beam.position.z).toBeCloseTo(index === 0 ? 0.26 : -0.26, 5);
      expect(beam.castShadow).toBe(false);
      expect(beam.receiveShadow).toBe(false);
    }
    world.dispose();
  });

  it('keeps the connecting cones faint and only the pool fully lit', () => {
    const { world, view, lights } = createFixture([1, 0]);
    syncVehicleLightView(view, lights, 1);

    for (const beam of view.beams) {
      const color = beam.geometry.getAttribute('color');
      // Apex at the lamp and the ground base centre are ~15% brightness.
      expect(color.getX(0)).toBeCloseTo(0.15, 5);
      expect(color.getX(1 + 16)).toBeCloseTo(0.15, 5);
      // Rim vertices fade to zero.
      for (let i = 1; i < 1 + 16; i += 1) {
        expect(color.getX(i)).toBe(0);
      }
    }
    const poolColor = view.pool.geometry.getAttribute('color');
    // Centre of the oval pool is fully lit, outermost ring is zero.
    expect(poolColor.getX(0)).toBe(1);
    const lastVertex = poolColor.count - 1;
    expect(poolColor.getX(lastVertex)).toBe(0);
    world.dispose();
  });

  it('lands the cones on the road and starts the single oval pool ahead of the  lamps', () => {
    const { world, view, lights } = createFixture([1, 0]);
    syncVehicleLightView(view, lights, 1);

    // Cones: apex at the lamp height, base on the road ahead along +X.
    for (const beam of view.beams) {
      const bounds = meshBounds(beam);
      expect(bounds.max.y).toBeCloseTo(0.38, 5);
      expect(bounds.min.y).toBeCloseTo(0.035, 5);
      expect(bounds.max.x).toBeGreaterThan(2.2);
      expect(bounds.max.x).toBeLessThan(3.1);
    }

    // Single pool: flat on the road, centred between the lamps and pushed
    // forward along +X, larger across the lane than the old per-lamp disc.
    const pool = meshBounds(view.pool);
    expect(pool.min.y).toBeCloseTo(0.035, 5);
    expect(pool.max.y).toBeCloseTo(0.035, 5);
    expect(view.pool.position.x).toBeCloseTo(0.8 + 1.6, 5);
    expect(view.pool.position.y).toBeCloseTo(0.035, 5);
    expect(view.pool.position.z).toBeCloseTo(0, 5);
    const lateral = pool.max.z - pool.min.z;
    const longitudinal = pool.max.x - pool.min.x;
    // One larger oval: stretched along the road, wider across the lane.
    expect(longitudinal).toBeGreaterThan(lateral);
    expect(lateral).toBeGreaterThan(1.5);
    expect(lateral).toBeLessThan(2.3);
    world.dispose();
  });

  it('points the cones and the oval pool along the truck forward axis (+Z)', () => {
    const { world, view, lights } = createFixture([0, 1]);
    syncVehicleLightView(view, lights, 1);
    const beam = view.beams[0];
    if (!beam) throw new Error('missing beam');
    const bounds = meshBounds(beam);
    expect(bounds.max.z).toBeGreaterThan(1.9);
    expect(bounds.max.z).toBeLessThan(2.6);
    // Pool pushed forward along +Z from the lamp midpoint.
    expect(view.pool.position.z).toBeCloseTo(1.6, 5);
    expect(view.pool.position.x).toBeCloseTo(0.8, 5);
    world.dispose();
  });
});
