import * as THREE from 'three';
import type { SurfaceMap } from '#/game';
import { addMesh } from '#/render/core/mesh';
import type { FarmWorld } from '#/render/core/world';
import { createAtlasTexture } from '#/render/world/atlas';
import { createWaterPlane, updateWaterPlane } from '#/render/world/water';

function createTerrainMaterial(world: FarmWorld): THREE.MeshToonMaterial {
  const { materials } = world;
  const base = materials.grass.clone();
  base.name = 'terrain';
  base.userData.eggTowerOwned = true;
  const atlas = createAtlasTexture();
  if (atlas) {
    base.map = atlas;
    base.color = new THREE.Color('#ffffff');
  }
  return base;
}

/**
 * Adds the merged terrain island (one mesh from the surface matrix) and the
 * surrounding water plane. Terrain includes grass, dirt, rocky path, sidewalk,
 * road, water cells and the seed-driven jagged side apron; buildings/props/
 * actors are overlays on top.
 */
export function addTerrain(world: FarmWorld, surfaceMap: SurfaceMap) {
  const { gl, scene, geometries } = world;
  const terrainMaterial = createTerrainMaterial(world);
  world.materials.terrain = terrainMaterial;
  addMesh(gl, {
    parent: scene,
    geometry: geometries.island,
    program: terrainMaterial,
    position: [0, 0, 0],
    scale: [1, 1, 1],
    castShadow: false,
    receiveShadow: true,
  });
  const water = createWaterPlane(surfaceMap);
  scene.add(water.mesh);
  world.extraDisposers?.push(() => {
    water.mesh.geometry.dispose();
    water.material.dispose();
    if (terrainMaterial.map) {
      terrainMaterial.map.dispose();
    }
    terrainMaterial.dispose();
  });
  return water;
}

export function updateEnvironmentBackdrop(
  world: FarmWorld,
  lighting: { starStrength: number; ambient: number },
  timeSeconds: number,
): void {
  if (world.water) {
    updateWaterPlane(world.water, lighting, timeSeconds);
  }
}
