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

function createFixture(forwardZ: 1 | -1): Fixture {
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
      [0.3, 0.4, forwardZ],
      [-0.3, 0.4, forwardZ],
    ],
    tailPositions: [
      [0.3, 0.4, -forwardZ],
      [-0.3, 0.4, -forwardZ],
    ],
    beamPosition: [0, 0.04, forwardZ * 2],
  });
  const lamps: VehicleLamp[] = [...headlamps, ...taillamps].map((mesh) => ({
    mesh,
    day: mesh.material as THREE.Material,
    night: mesh.material === headDay ? lights.headLit : lights.tailLit,
  }));
  return { world, parent, view, lights, lamps, headDay, tailDay };
}

describe('vehicle light rig', () => {
  it('hides glows and the road beam in daylight', () => {
    const { world, view, lights, lamps, headDay } = createFixture(1);
    syncVehicleLightView(view, lights, 0);
    expect(view.glowGroup.visible).toBe(false);
    expect(view.beam.visible).toBe(false);
    expect(lamps[0]?.mesh.material).toBe(headDay);
    expect(view.glowGroup.children).toHaveLength(4);
    world.dispose();
  });

  it('shows additive glows and a forward beam at night', () => {
    const { world, view, lights, lamps } = createFixture(1);
    syncVehicleLightView(view, lights, 1);
    expect(view.glowGroup.visible).toBe(true);
    expect(view.beam.visible).toBe(true);
    expect(lamps[0]?.mesh.material).toBe(lights.headLit);
    expect(lamps[2]?.mesh.material).toBe(lights.tailLit);
    expect(lights.headGlow.opacity).toBeGreaterThan(0);
    expect(lights.beam.opacity).toBeGreaterThan(0);
    // Beam sits ahead of the bumper along +Z and casts no shadow.
    expect(view.beam.position.z).toBeGreaterThan(0);
    expect(view.beam.castShadow).toBe(false);
    world.dispose();
  });

  it('places the beam behind the model when the front faces -Z', () => {
    const { world, view, lights } = createFixture(-1);
    syncVehicleLightView(view, lights, 1);
    expect(view.beam.position.z).toBeLessThan(0);
    world.dispose();
  });
});
