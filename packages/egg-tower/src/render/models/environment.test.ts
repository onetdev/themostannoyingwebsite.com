import * as THREE from 'three';
import { clockConfig, worldConfig } from '#/config';
import {
  CUSTOMER_AREA_ROW_COUNT,
  FARM_TILE_BOUNDS,
  PERIMETER_FENCE_RUNS,
  surfaceAt,
  TRUCK_GATE_TILE_RECT,
  tileRectToWorld,
} from '#/game';
import {
  generateIslandLayout,
  getCustomerAreaRects,
} from '#/game/layout/island-layout';
import { FARM_LAYOUT } from '#/game/layout/positions';
import { getDayNightLighting } from '#/render/core/day-night';
import { createFarmWorld } from '#/render/core/world';
import { updateWaterPlane } from '#/render/world/water';
import { createStaticEnvironment } from './environment';
import { addRoadMarkings } from './environment/road';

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
    world.dispose();
  });

  it('floats the island above the water so the full slab wall shows', () => {
    const world = createFarmWorld(null);
    createStaticEnvironment(world);
    // Water sits at or below the island base, not partway up the wall, so the
    // full slab is visible.
    expect(world.water).toBeDefined();
    expect(world.water?.mesh.position.y).toBeLessThanOrEqual(-2);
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

  it('leaves the driving lanes free of painted passing arrows', () => {
    const world = createFarmWorld(null);
    const layout = generateIslandLayout(worldConfig.defaultIslandSeed);
    addRoadMarkings(world, layout);
    const arrows = meshesMatching(world.scene, world.materials.roadLine).filter(
      (mesh) => mesh.scale.x < 0.8,
    );
    expect(arrows).toHaveLength(0);
    world.dispose();
  });

  it('keeps every road divider dash fully inside the island road edges', () => {
    for (const seed of [0, 42, worldConfig.defaultIslandSeed]) {
      const layout = generateIslandLayout(seed);
      const roadBounds = tileRectToWorld(getCustomerAreaRects(layout).road);
      const world = createFarmWorld(null);
      addRoadMarkings(world, layout);
      const dashes = meshesMatching(world.scene, world.materials.roadLine);
      expect(dashes.length).toBeGreaterThan(3);
      for (const dash of dashes) {
        expect(dash.position.x - dash.scale.x / 2).toBeGreaterThan(
          roadBounds.minX,
        );
        expect(dash.position.x + dash.scale.x / 2).toBeLessThan(
          roadBounds.maxX,
        );
      }
      world.dispose();
    }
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

  it('instances the apron vegetation instead of one mesh per plant', () => {
    const world = createFarmWorld(null);
    createStaticEnvironment(world);
    const instanced: THREE.InstancedMesh[] = [];
    world.scene.traverse((object) => {
      if (object instanceof THREE.InstancedMesh) {
        instanced.push(object);
      }
    });
    // Shrubs, blossoms, trees (trunk/crowns) and the wheat field are all
    // instanced, so there are several instanced meshes in total.
    expect(instanced.length).toBeGreaterThanOrEqual(5);
    world.dispose();
  });

  it('drops the old straight forest belts and keeps apron trees inside the map envelope', () => {
    const world = createFarmWorld(null);
    createStaticEnvironment(world);
    const map = world.surfaceMap;
    if (!map) {
      throw new Error('expected surface map');
    }
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    let trunksChecked = 0;
    world.scene.traverse((object) => {
      if (!(object instanceof THREE.InstancedMesh)) {
        return;
      }
      // Trunk instances sit at y≈0.55*scale, i.e. low; crowns are high.
      for (let i = 0; i < object.count; i += 1) {
        object.getMatrixAt(i, matrix);
        position.setFromMatrixPosition(matrix);
        if (position.y > 1.2) {
          continue;
        }
        trunksChecked += 1;
        // Aligned with the occupied surface cells (plants only on apron cells).
        expect(
          surfaceAt(map, Math.floor(position.x), Math.floor(position.z)),
        ).not.toBeNull();
      }
    });
    expect(trunksChecked).toBeGreaterThan(0);
    // No tree/trunk stands in the old 6-wide decor envelope outside the jagged
    // apron: the island bounds now end at the road's outer edge (no south strip).
    const { maxTZ } = map.bounds;
    expect(maxTZ).toBeLessThan(
      FARM_TILE_BOUNDS.maxTZ + CUSTOMER_AREA_ROW_COUNT + 1,
    );
    world.dispose();
  });

  it('builds headless, without a document or WebGL context', () => {
    expect(typeof document).toBe('undefined');
    const world = createFarmWorld(null);
    expect(() => createStaticEnvironment(world)).not.toThrow();
    expect(world.gl).toBeNull();
    world.dispose();
  });

  it('darkens the backdrop at night and keeps it sea-blue at noon', () => {
    const world = createFarmWorld(null);
    createStaticEnvironment(world);
    const water = world.water;
    if (!water) {
      throw new Error('expected the water plane');
    }
    const night = getDayNightLighting(0);
    const noon = getDayNightLighting(clockConfig.phases.noon);
    updateWaterPlane(water, night, 10);
    const nightSea = water.uniforms.uColor.value;
    expect(nightSea.r).toBeLessThan(0.02);
    expect(nightSea.g).toBeLessThan(0.03);
    expect(nightSea.b).toBeLessThan(0.06);
    expect(water.uniforms.uStarStrength.value).toBe(1);
    expect(water.uniforms.uTime.value).toBe(10);

    updateWaterPlane(water, noon, 20);
    const daySea = water.uniforms.uColor.value;
    expect(daySea.b).toBeGreaterThan(daySea.r);
    expect(daySea.b).toBeGreaterThan(0.2);
    expect(water.uniforms.uStarStrength.value).toBe(0);
    world.dispose();
  });
});
