import * as THREE from 'three';
import {
  buildSurfaceMap,
  FARM_LAYOUT,
  PERIMETER_FENCE_RUNS,
  surfaceAt,
  TRUCK_GATE_TILE_RECT,
  tileRectToWorld,
} from '../../game';
import { createFarmWorld } from '../core/world';
import { createStaticEnvironment } from './environment';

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

function terrainMeshes(
  root: THREE.Object3D,
  world: ReturnType<typeof createFarmWorld>,
) {
  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (
      object instanceof THREE.Mesh &&
      object.geometry === world.geometries.island
    ) {
      meshes.push(object);
    }
  });
  return meshes;
}

describe('static environment terrain', () => {
  it('adds one merged terrain mesh built from the authored surface matrix', () => {
    const world = createFarmWorld(null);
    createStaticEnvironment(world);

    // Terrain is one mesh — not one object per cell.
    const meshes = terrainMeshes(world.scene, world);
    expect(meshes).toHaveLength(1);
    expect(meshes[0]?.material).toBe(world.materials.terrain);
    expect(world.surfaceMap).toBeDefined();
    void buildSurfaceMap();
    void surfaceAt;
    world.dispose();
  });

  it('adds a surrounding water plane below the island top', () => {
    const world = createFarmWorld(null);
    createStaticEnvironment(world);
    expect(world.water).toBeDefined();
    expect(world.water?.mesh.position.y).toBeLessThan(0);
    world.dispose();
  });

  it('keeps road markings, gate strip and fence rails as overlay props', () => {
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

    const rails = meshesMatching(world.scene, world.materials.fence);
    expect(rails.length).toBeGreaterThan(0);
    for (const run of PERIMETER_FENCE_RUNS) {
      const bounds = tileRectToWorld(run);
      const width = bounds.maxX - bounds.minX;
      const depth = bounds.maxZ - bounds.minZ;
      const horizontal = width >= depth;
      const fixed = horizontal
        ? (bounds.minZ + bounds.maxZ) / 2
        : (bounds.minX + bounds.maxX) / 2;
      const hits = rails.filter((mesh) => {
        if (horizontal) {
          return (
            Math.abs(mesh.position.z - fixed) < 1e-6 &&
            Math.hypot(mesh.scale.x - width, mesh.scale.z - 0.2) < 0.05
          );
        }
        return (
          Math.abs(mesh.position.x - fixed) < 1e-6 &&
          Math.hypot(mesh.scale.z - depth, mesh.scale.x - 0.2) < 0.05
        );
      });
      expect({ run: run.id, found: hits.length > 0 }).toEqual({
        run: run.id,
        found: true,
      });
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

  it('instances the forest belt instead of one mesh per tree', () => {
    const world = createFarmWorld(null);
    createStaticEnvironment(world);
    const instanced: THREE.InstancedMesh[] = [];
    world.scene.traverse((object) => {
      if (object instanceof THREE.InstancedMesh) {
        instanced.push(object);
      }
    });
    // 3 instanced tree meshes per side (trunk/crown/light crown) + wheat.
    const treeInstances = instanced.filter(
      (mesh) => mesh.count === 15 * 4 || mesh.count > 40,
    );
    expect(treeInstances.length).toBeGreaterThanOrEqual(6);
    world.dispose();
  });

  it('builds headless, without a document or WebGL context', () => {
    expect(typeof document).toBe('undefined');
    const world = createFarmWorld(null);
    expect(() => createStaticEnvironment(world)).not.toThrow();
    expect(world.gl).toBeNull();
    world.dispose();
  });
});
