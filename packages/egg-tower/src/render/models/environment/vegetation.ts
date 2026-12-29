import * as THREE from 'three';
import { type ApronPlant, type IslandLayout, WILDFLOWER_TILES } from '#/game';
import { FARM_LAYOUT } from '#/game/layout/positions';
import { addMesh } from '#/render/core/mesh';
import type { FarmWorld } from '#/render/core/world';
import { getWheatModelAssets } from '#/render/models/corn-model';
import { applyWindSway } from '#/render/world/wind';

export function addWheatField(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const { wheatField } = FARM_LAYOUT;
  const fieldRect = wheatField.rect;
  const minX = fieldRect.tx;
  const maxX = fieldRect.tx + fieldRect.tw;
  const centerX = (minX + maxX) / 2;
  const centerZ = (wheatField.minZ + wheatField.maxZ) / 2;
  const depth = wheatField.maxZ - wheatField.minZ;

  addMesh(gl, {
    parent: scene,
    geometry: geometries.ground,
    program: materials.cornSoil,
    position: [centerX, 0.001, centerZ],
    scale: [(maxX - minX) / 76, depth / 64, 1],
    rotationY: 0,
  }).rotation.x = -Math.PI / 2;

  // Rows of low-poly wheat plants filling the 5-row field, drawn as one
  // InstancedMesh of the shared merged wheat-plant geometry.
  const assets = getWheatModelAssets(world);
  const rowCount = 5;
  const stalkCount = 44;
  const total = rowCount * stalkCount;
  const plantMesh = new THREE.InstancedMesh(
    assets.plantGeometry,
    assets.plantMaterial,
    total,
  );
  plantMesh.castShadow = false;
  plantMesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let index = 0;
  for (let row = 0; row < rowCount; row += 1) {
    const z = wheatField.minZ + 0.5 + (row * (depth - 1.0)) / rowCount;
    for (let col = 0; col < stalkCount; col += 1) {
      const x = minX + 0.3 + (col * (maxX - minX - 0.6)) / (stalkCount - 1);
      const scale = 0.95 + ((row + col) % 3) * 0.12;
      dummy.position.set(x, 0, z);
      dummy.scale.set(scale, scale, scale);
      dummy.rotation.set(0, ((row * 17 + col * 31) % 7) * 0.9, 0);
      dummy.updateMatrix();
      plantMesh.setMatrixAt(index, dummy.matrix);
      index += 1;
    }
  }
  plantMesh.instanceMatrix.needsUpdate = true;
  scene.add(plantMesh);
}

/** Shrub clump offsets inside one apron cell (centre-relative, of the cell). */
const SHRUB_CLUMPS: readonly { x: number; z: number; scale: number }[] = [
  { x: -0.2, z: 0.08, scale: 0.42 },
  { x: 0.14, z: -0.12, scale: 0.52 },
  { x: 0.26, z: 0.16, scale: 0.36 },
  { x: -0.08, z: -0.24, scale: 0.38 },
];

/**
 * Instanced apron vegetation: small shrub clumps on ~half of the apron cells
 * and occasional trees (plus the guaranteed east-side tree). Purely decorative
 * — collision/nav never read these. Trees share the wind-swayed crown
 * materials; every instance stands on its apron cell inside the island bounds.
 */
export function addApronVegetation(world: FarmWorld, layout: IslandLayout) {
  const { scene, geometries, materials, wind } = world;
  const shrubs = layout.plants.filter((plant) => plant.kind === 'shrub');
  const trees = layout.plants.filter((plant) => plant.kind === 'tree');

  if (shrubs.length > 0) {
    const shrubCount = shrubs.length * SHRUB_CLUMPS.length;
    const shrubCrowns = new THREE.InstancedMesh(
      geometries.sphere,
      materials.treeCrown,
      shrubCount,
    );
    shrubCrowns.castShadow = true;
    shrubCrowns.receiveShadow = true;
    shrubCrowns.frustumCulled = false;
    const blossoms = new THREE.InstancedMesh(
      geometries.sphere,
      materials.egg,
      shrubs.length,
    );
    blossoms.castShadow = false;
    blossoms.receiveShadow = false;
    blossoms.frustumCulled = false;
    const dummy = new THREE.Object3D();
    let shrubIndex = 0;
    shrubs.forEach((shrub, plantIndex) => {
      const baseX = shrub.tx + 0.5;
      const baseZ = shrub.tz + 0.5;
      SHRUB_CLUMPS.forEach((clump) => {
        dummy.position.set(
          baseX + clump.x,
          clump.scale * 0.42,
          baseZ + clump.z,
        );
        dummy.scale.set(clump.scale, clump.scale * 0.86, clump.scale * 0.9);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        shrubCrowns.setMatrixAt(shrubIndex, dummy.matrix);
        shrubIndex += 1;
      });
      dummy.position.set(baseX + 0.12, 0.38, baseZ - 0.06);
      dummy.scale.set(0.1, 0.1, 0.1);
      dummy.updateMatrix();
      blossoms.setMatrixAt(plantIndex, dummy.matrix);
    });
    shrubCrowns.instanceMatrix.needsUpdate = true;
    blossoms.instanceMatrix.needsUpdate = true;
    scene.add(shrubCrowns, blossoms);
  }

  if (trees.length === 0) {
    return;
  }
  const trunkMaterial = materials.treeTrunk;
  const crownMaterial = materials.treeCrown.clone();
  crownMaterial.userData.eggTowerOwned = true;
  const crownLightMaterial = materials.treeCrownLight.clone();
  crownLightMaterial.userData.eggTowerOwned = true;
  if (wind) {
    applyWindSway(crownMaterial, wind);
    applyWindSway(crownLightMaterial, wind);
  }
  const trunks = new THREE.InstancedMesh(
    geometries.cylinder,
    trunkMaterial,
    trees.length,
  );
  const crowns = new THREE.InstancedMesh(
    geometries.sphere,
    crownMaterial,
    trees.length,
  );
  const crownLights = new THREE.InstancedMesh(
    geometries.sphere,
    crownLightMaterial,
    trees.length,
  );
  const dummy = new THREE.Object3D();
  trees.forEach((tree: ApronPlant, index) => {
    const x = tree.tx + 0.5;
    const z = tree.tz + 0.5;
    const scale = 0.95 + ((index * 7) % 5) * 0.04;
    dummy.position.set(x, 0.55 * scale, z);
    dummy.scale.set(0.3 * scale, 1.1 * scale, 0.3 * scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(index, dummy.matrix);

    dummy.position.set(x, 1.55 * scale, z);
    dummy.scale.set(1.5 * scale, 1.6 * scale, 1.5 * scale);
    dummy.updateMatrix();
    crowns.setMatrixAt(index, dummy.matrix);

    dummy.position.set(x + 0.3 * scale, 1.95 * scale, z - 0.2 * scale);
    dummy.scale.set(scale, 1.1 * scale, scale);
    dummy.updateMatrix();
    crownLights.setMatrixAt(index, dummy.matrix);
  });
  for (const mesh of [trunks, crowns, crownLights]) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
}
export function addWildflowers(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const clusters: Array<[number, number]> = WILDFLOWER_TILES.map(
    ({ tx, tz }) => [tx + 0.5, tz + 0.5],
  );
  for (const [x, z] of clusters) {
    for (let index = 0; index < 3; index += 1) {
      const offsetX = (index - 1) * 0.24;
      const offsetZ = ((index * 7) % 3) * 0.16 - 0.16;
      addMesh(gl, {
        parent: scene,
        geometry: geometries.sphere,
        program: materials.cornLeaf,
        position: [x + offsetX, 0.06, z + offsetZ],
        scale: [0.22, 0.12, 0.22],
      });
      addMesh(gl, {
        parent: scene,
        geometry: geometries.sphere,
        program: index % 2 === 0 ? materials.star : materials.egg,
        position: [x + offsetX, 0.15, z + offsetZ],
        scale: [0.12, 0.11, 0.12],
      });
    }
  }
}
