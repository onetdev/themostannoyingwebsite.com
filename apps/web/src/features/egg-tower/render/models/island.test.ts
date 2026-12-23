import * as THREE from 'three';
import {
  createFarmWorld,
  type FarmWorld,
  GROUND_DEPTH,
  GROUND_WIDTH,
  ISLAND_DEPTH,
  ISLAND_FOOTPRINT_DEPTH,
  ISLAND_FOOTPRINT_WIDTH,
  ISLAND_RADIUS,
} from '../core/world';
import { createStaticEnvironment } from './environment';

/** The grass plane sits at y = -0.01 in `createStaticEnvironment`. */
const GRASS_Y = -0.01;

function findIslandMesh(world: FarmWorld): THREE.Mesh {
  const meshes: THREE.Mesh[] = [];
  world.scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      meshes.push(object);
    }
  });
  // Identify by geometry identity rather than position, so the assertions stay
  // honest if the island is ever moved.
  const matches = meshes.filter(
    (mesh) => mesh.geometry === world.geometries.island,
  );
  expect(matches).toHaveLength(1);
  return matches[0] as THREE.Mesh;
}

/** World-space Y extents of a mesh, from its own geometry bounding box. */
function worldYExtent(mesh: THREE.Mesh): { top: number; bottom: number } {
  mesh.updateWorldMatrix(true, false);
  const geometry = mesh.geometry;
  if (!geometry.boundingBox) {
    geometry.computeBoundingBox();
  }
  const box = (geometry.boundingBox as THREE.Box3).clone();
  box.applyMatrix4(mesh.matrixWorld);
  return { top: box.max.y, bottom: box.min.y };
}

/** World-space X/Z extents of a mesh, from its own geometry bounding box. */
function worldFootprint(mesh: THREE.Mesh): {
  width: number;
  depth: number;
} {
  mesh.updateWorldMatrix(true, false);
  const geometry = mesh.geometry;
  if (!geometry.boundingBox) {
    geometry.computeBoundingBox();
  }
  const box = (geometry.boundingBox as THREE.Box3).clone();
  box.applyMatrix4(mesh.matrixWorld);
  const size = box.getSize(new THREE.Vector3());
  return { width: size.x, depth: size.z };
}

describe('floating dirt island', () => {
  it('adds exactly one island mesh built on the shared island geometry', () => {
    const world = createFarmWorld(null);
    createStaticEnvironment(world);

    // One mesh, not one per band: the bands are geometry groups, not objects.
    const islandMeshes: THREE.Mesh[] = [];
    world.scene.traverse((object) => {
      if (
        object instanceof THREE.Mesh &&
        object.geometry === world.geometries.island
      ) {
        islandMeshes.push(object);
      }
    });
    expect(islandMeshes).toHaveLength(1);

    // And the geometry itself is a single reusable instance on the world.
    expect(world.geometries.island).toBeInstanceOf(THREE.BufferGeometry);
    // Cost guard: a diorama block does not need a tournament-grade mesh.
    const triangles =
      (islandMeshes[0]?.geometry.attributes.position?.count ?? 0) / 3;
    expect(triangles).toBeLessThan(3000);

    world.dispose();
  });

  it('paints the wall in height bands so the side reads as layered soil', () => {
    const world = createFarmWorld(null);
    createStaticEnvironment(world);
    const island = findIslandMesh(world);

    // A material array indexed by group is what lets one mesh carry the turf
    // lip, dirt wall, rock seam and deep base without four separate meshes.
    expect(Array.isArray(island.material)).toBe(true);
    const materials = island.material as THREE.Material[];
    expect(materials.length).toBeGreaterThanOrEqual(4);
    for (const material of materials) {
      expect(material).toBeInstanceOf(THREE.MeshToonMaterial);
    }

    const groups = world.geometries.island.groups;
    expect(groups.length).toBe(materials.length);
    expect(new Set(groups.map((group) => group.materialIndex))).toEqual(
      new Set(materials.map((_, index) => index)),
    );

    // Every band must own real triangles. The band edges derive from the
    // corner radius, so a bad edge would leave an empty stratum and the wall
    // would collapse to a flat colour.
    for (const group of groups) {
      expect(group.count).toBeGreaterThan(0);
    }

    world.dispose();
  });

  it('tucks its top face under the grass plane', () => {
    const world = createFarmWorld(null);
    createStaticEnvironment(world);
    const island = findIslandMesh(world);
    const { top, bottom } = worldYExtent(island);

    // Strictly below the grass so the two surfaces cannot z-fight.
    expect(top).toBeLessThan(GRASS_Y);
    // Close enough that the grass still hides the seam.
    expect(top).toBeGreaterThan(GRASS_Y - 0.5);

    // Block height stays in the 2-3 unit diorama range.
    const height = top - bottom;
    expect(height).toBeGreaterThanOrEqual(2);
    expect(height).toBeLessThanOrEqual(3);
    expect(height).toBeCloseTo(ISLAND_DEPTH, 5);

    world.dispose();
  });

  it('overshoots the grass plane enough that the rounded top still covers it', () => {
    const world = createFarmWorld(null);
    createStaticEnvironment(world);
    const island = findIslandMesh(world);
    const { width, depth } = worldFootprint(island);

    // Footprint, measured from the geometry itself.
    expect(width).toBeCloseTo(ISLAND_FOOTPRINT_WIDTH, 5);
    expect(depth).toBeCloseTo(ISLAND_FOOTPRINT_DEPTH, 5);

    // Rounding pulls the flat top face inward by one radius per side, so the
    // visible top must still be wider than the grass it hides.
    expect(width - 2 * ISLAND_RADIUS).toBeGreaterThanOrEqual(GROUND_WIDTH);
    expect(depth - 2 * ISLAND_RADIUS).toBeGreaterThanOrEqual(GROUND_DEPTH);

    world.dispose();
  });

  it('casts and receives shadows', () => {
    const world = createFarmWorld(null);
    createStaticEnvironment(world);
    const island = findIslandMesh(world);

    expect(island.castShadow).toBe(true);
    expect(island.receiveShadow).toBe(true);

    world.dispose();
  });

  it('builds headless, without a document or WebGL context', () => {
    // Jest runs this in the node environment: no canvas, no WebGL. If the
    // island ever needed a renderer this would throw before the assertion.
    expect(typeof document).toBe('undefined');

    const world = createFarmWorld(null);
    expect(() => createStaticEnvironment(world)).not.toThrow();
    expect(world.gl).toBeNull();

    // Exercises the shared dispose loop, which must free the island geometry.
    const disposeSpy = jest.spyOn(world.geometries.island, 'dispose');
    world.dispose();
    expect(disposeSpy).toHaveBeenCalled();

    world.dispose();
  });
});
