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
  const headDay = world.materials.headlightOff;
  const tailDay = world.materials.taillightOff;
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
  it('hides glows and both projections in daylight', () => {
    const { world, view, lights, lamps, headDay } = createFixture([1, 0]);
    syncVehicleLightView(view, lights, 0);
    expect(view.glowGroup.visible).toBe(false);
    expect(view.pool.visible).toBe(false);
    expect(view.tailPool.visible).toBe(false);
    expect(lamps[0]?.mesh.material).toBe(headDay);
    expect(view.glowGroup.children).toHaveLength(4);
    world.dispose();
  });

  it('swaps the lamps and shows the head and tail projections at night', () => {
    const { world, view, lights, lamps } = createFixture([1, 0]);
    syncVehicleLightView(view, lights, 1);
    expect(view.glowGroup.visible).toBe(true);
    expect(view.pool.visible).toBe(true);
    expect(view.tailPool.visible).toBe(true);
    expect(lamps[0]?.mesh.material).toBe(lights.headLit);
    expect(lamps[2]?.mesh.material).toBe(lights.tailLit);
    expect(lights.headGlow.opacity).toBeGreaterThan(0);
    expect(lights.beam.uniforms.uOpacity.value).toBeGreaterThan(0);
    // The tail pool is much dimmer than the headlight beam.
    expect(lights.tailBeam.opacity).toBeGreaterThan(0);
    expect(lights.tailBeam.opacity).toBeLessThan(
      lights.beam.uniforms.uOpacity.value * 0.4,
    );
    world.dispose();
  });

  it('uses one shared smooth beam shader material for every vehicle', () => {
    const a = createFixture([1, 0]);
    const b = createFixture([0, 1]);
    syncVehicleLightView(a.view, a.lights, 1);
    syncVehicleLightView(b.view, b.lights, 1);
    expect(a.view.pool.material).toBe(a.lights.beam);
    expect(a.view.pool.material).toBeInstanceOf(THREE.ShaderMaterial);
    expect(a.lights.beam.blending).toBe(THREE.AdditiveBlending);
    // The wedge shape is computed per-fragment; the mesh is a single quad
    // covering the beam footprint with the body width baked in.
    const position = a.view.pool.geometry.getAttribute('position');
    expect(position.count).toBe(4);
    const bodyWidths = a.view.pool.geometry.getAttribute('aCarHalfWidth');
    expect(bodyWidths.getX(0)).toBeCloseTo(0.4, 5);
    // Far end widens to the trapezoid width.
    const farWidths = a.view.pool.geometry.getAttribute('aFarHalfWidth');
    expect(farWidths.getX(0)).toBeGreaterThan(bodyWidths.getX(0));
    const plane = a.view.pool.geometry.getAttribute('aPlane');
    expect(plane.getY(0)).toBe(0);
    expect(plane.getY(2)).toBeGreaterThan(2);
    a.world.dispose();
    b.world.dispose();
  });

  it('keeps the tail pool smooth with a faded rim', () => {
    const { world, view, lights } = createFixture([1, 0]);
    syncVehicleLightView(view, lights, 1);
    const tailColor = view.tailPool.geometry.getAttribute('color');
    expect(tailColor.getX(0)).toBe(1);
    expect(tailColor.getX(tailColor.count - 1)).toBe(0);
    // Smooth multi-ring falloff: strictly decreasing from centre to rim.
    let previous = Number.POSITIVE_INFINITY;
    for (let i = 0; i < tailColor.count; i += 1) {
      const value = tailColor.getX(i);
      expect(value).toBeLessThanOrEqual(previous);
      previous = value;
    }
    world.dispose();
  });

  it('projects the beam ahead of the bumper and the smaller tail pool behind', () => {
    const { world, view, lights } = createFixture([1, 0]);
    syncVehicleLightView(view, lights, 1);

    // Both projections lie flat on the road plane.
    for (const pool of [view.pool, view.tailPool]) {
      const bounds = meshBounds(pool);
      expect(bounds.min.y).toBeCloseTo(0.035, 5);
      expect(bounds.max.y).toBeCloseTo(0.035, 5);
    }

    // Beam origin just ahead of the lamps along +X, covering the car width.
    expect(view.pool.position.x).toBeCloseTo(0.8 + 0.15, 5);
    expect(view.pool.position.y).toBeCloseTo(0.035, 5);
    expect(view.pool.position.z).toBeCloseTo(0, 5);
    const headBounds = meshBounds(view.pool);
    const lateral = headBounds.max.z - headBounds.min.z;
    const longitudinal = headBounds.max.x - headBounds.min.x;
    expect(longitudinal).toBeGreaterThan(2.5);
    // Quad covers the full wedge footprint, wider than the body width.
    expect(lateral).toBeGreaterThan(1.5);
    expect(headBounds.min.x).toBeCloseTo(0.95, 2);

    // Tail pool sits behind the tail lamps (-X) and is smaller than the beam.
    expect(view.tailPool.position.x).toBeCloseTo(-0.8 - 0.55, 5);
    expect(view.tailPool.position.y).toBeCloseTo(0.035, 5);
    expect(view.tailPool.position.z).toBeCloseTo(0, 5);
    const tailBounds = meshBounds(view.tailPool);
    expect(tailBounds.max.x - tailBounds.min.x).toBeLessThan(longitudinal);
    expect(tailBounds.max.z - tailBounds.min.z).toBeLessThan(lateral);
    world.dispose();
  });

  it('points the beam and tail pool along the truck forward axis (+Z)', () => {
    const { world, view, lights } = createFixture([0, 1]);
    syncVehicleLightView(view, lights, 1);
    expect(view.pool.position.z).toBeCloseTo(0.15, 5);
    expect(view.pool.position.x).toBeCloseTo(0.8, 5);
    expect(view.tailPool.position.z).toBeCloseTo(-0.55, 5);
    // Fixture rear lamps sit at x = -0.8; the pool is behind them along -Z.
    expect(view.tailPool.position.x).toBeCloseTo(-0.8, 5);
    const bounds = meshBounds(view.pool);
    expect(bounds.max.z).toBeGreaterThan(2.5);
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
