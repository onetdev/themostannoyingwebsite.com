import * as THREE from 'three';
import {
  CUSTOMER_PAVEMENT_TILE_RECT,
  CUSTOMER_ROAD_TILE_RECT,
  FARM_LAYOUT,
  FARM_PATH_PATCHES,
  PERIMETER_FENCE_RUNS,
  TRUCK_GATE_TILE_RECT,
  tileRectToWorld,
} from '../../game';
import { createFarmWorld } from '../core/world';
import { createStaticEnvironment } from './environment';

function flatGroundMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (
      object instanceof THREE.Mesh &&
      object.rotation.x === -Math.PI / 2 &&
      object.position.y <= 0.01
    ) {
      meshes.push(object);
    }
  });
  return meshes;
}

function meshesMatching(
  root: THREE.Object3D,
  program: THREE.Material,
): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof THREE.Mesh && object.material === program) {
      meshes.push(object);
    }
  });
  return meshes;
}

describe('static environment ground', () => {
  it('paints dirt paths into the single ground mesh instead of extra strips', () => {
    const world = createFarmWorld(null);
    const environment = createStaticEnvironment(world);

    const groundMaterial = world.materials.grass;
    expect(groundMaterial.name).toBe('ground');
    // Node has no 2D canvas, so the baked material falls back to flat grass.
    expect(groundMaterial.map).toBeNull();

    // Ground, pavement, road and wheat-field soil are the only flat meshes at
    // ground level; the old per-patch dirt strips no longer exist.
    const flats = flatGroundMeshes(world.scene);
    expect(flats).toHaveLength(4);
    expect(
      flats.filter((mesh) => mesh.material === groundMaterial),
    ).toHaveLength(1);
    for (const patch of FARM_PATH_PATCHES) {
      expect(
        flats.some(
          (mesh) =>
            Math.abs(mesh.position.x - patch.x) < 1e-6 &&
            Math.abs(mesh.position.z - patch.z) < 1e-6 &&
            mesh.position.y > 0.001,
        ),
      ).toBe(false);
    }
    // Pond creatures live in the pond-life view, not the static environment.
    expect(environment.gate.left).toBeInstanceOf(THREE.Group);
    world.dispose();
  });

  it('derives pavement and road extents from the shared customer tile rects', () => {
    const world = createFarmWorld(null);
    createStaticEnvironment(world);
    const pavementBounds = tileRectToWorld(CUSTOMER_PAVEMENT_TILE_RECT);
    const roadBounds = tileRectToWorld(CUSTOMER_ROAD_TILE_RECT);

    const pavement = meshesMatching(world.scene, world.materials.sidewalk);
    expect(pavement).toHaveLength(1);
    expect(pavement[0]?.position.x).toBeCloseTo(
      (pavementBounds.minX + pavementBounds.maxX) / 2,
      5,
    );
    expect(pavement[0]?.position.z).toBeCloseTo(
      (pavementBounds.minZ + pavementBounds.maxZ) / 2,
      5,
    );

    const road = meshesMatching(world.scene, world.materials.road);
    expect(road).toHaveLength(1);
    expect(road[0]?.position.x).toBeCloseTo(
      (roadBounds.minX + roadBounds.maxX) / 2,
      5,
    );
    expect(road[0]?.position.z).toBeCloseTo(
      (roadBounds.minZ + roadBounds.maxZ) / 2,
      5,
    );
    world.dispose();
  });

  it('draws the truck gate strip at its shared tile rect', () => {
    const world = createFarmWorld(null);
    createStaticEnvironment(world);
    const gateBounds = tileRectToWorld(TRUCK_GATE_TILE_RECT);
    const gates = meshesMatching(world.scene, world.materials.gate);
    const expected = {
      x: (gateBounds.minX + gateBounds.maxX) / 2,
      z: (gateBounds.minZ + gateBounds.maxZ) / 2,
    };
    expect(
      gates.some(
        (mesh) =>
          Math.abs(mesh.position.x - expected.x) < 1e-6 &&
          Math.abs(mesh.position.z - expected.z) < 1e-6,
      ),
    ).toBe(true);
    world.dispose();
  });

  it('builds perimeter fence rails at every shared fence run', () => {
    const world = createFarmWorld(null);
    createStaticEnvironment(world);
    const rails = meshesMatching(world.scene, world.materials.fence);
    expect(rails.length).toBeGreaterThan(0);
    // Every perimeter run center appears on the rendered rails.
    for (const run of PERIMETER_FENCE_RUNS) {
      const bounds = tileRectToWorld(run);
      const width = bounds.maxX - bounds.minX;
      const depth = bounds.maxZ - bounds.minZ;
      const horizontal = width >= depth;
      const fixed = horizontal
        ? (bounds.minZ + bounds.maxZ) / 2
        : (bounds.minX + bounds.maxX) / 2;
      const from = horizontal ? bounds.minX : bounds.minZ;
      const length = horizontal ? width : depth;
      const expectedAt = (from + length / 2).toFixed(2);
      const hits = rails.filter((mesh) => {
        if (horizontal) {
          return (
            Math.abs(mesh.position.z - fixed) < 1e-6 &&
            Math.hypot(mesh.scale.x - length, mesh.scale.z - 0.2) < 0.05
          );
        }
        return (
          Math.abs(mesh.position.x - fixed) < 1e-6 &&
          Math.hypot(mesh.scale.z - length, mesh.scale.x - 0.2) < 0.05
        );
      });
      expect({ run: run.id, found: hits.length > 0 }).toEqual({
        run: run.id,
        found: true,
      });
      expect(
        hits.some(
          (mesh) =>
            Math.abs(
              (horizontal ? mesh.position.x : mesh.position.z) -
                Number(expectedAt),
            ) < 0.05,
        ),
      ).toBe(true);
    }
    world.dispose();
  });

  it('anchors the farm gate leaves at the truck lane gate', () => {
    const world = createFarmWorld(null);
    const environment = createStaticEnvironment(world);
    const { gate } = FARM_LAYOUT;
    expect(environment.gate.left.position.x).toBeCloseTo(
      gate.x - gate.width / 2,
      5,
    );
    expect(environment.gate.right.position.x).toBeCloseTo(
      gate.x + gate.width / 2,
      5,
    );
    expect(environment.gate.left.position.z).toBeCloseTo(gate.z, 5);
    world.dispose();
  });
});
