import * as THREE from 'three';
import { getWheatClumpPositions } from '#/game/derived-stats';
import {
  createProgressBar,
  type ProgressBar,
  updateWorldBar,
} from '#/render/core/progress';
import type { FarmWorld } from '#/render/core/world';
import { getWheatModelAssets } from '#/render/models/corn-model';

export interface WheatFieldView {
  clumps: { x: number; z: number }[];
  plants: THREE.InstancedMesh;
  stubble: THREE.InstancedMesh;
  handPick: ProgressBar;
}

const dummy = new THREE.Object3D();

interface InstanceSpec {
  mesh: THREE.InstancedMesh;
  index: number;
  position: [number, number, number];
  scale: [number, number, number];
  rotationY?: number;
}

function addInstance({
  mesh,
  index,
  position,
  scale,
  rotationY = 0,
}: InstanceSpec): void {
  dummy.position.set(...position);
  dummy.scale.set(...scale);
  dummy.rotation.set(0, rotationY, 0);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
  mesh.instanceMatrix.needsUpdate = true;
}

const WHEAT_FIELD_PLANT_SCALE = 1.15;
const WHEAT_FIELD_STUBBLE_SCALE = 0.16;

export function createWheatField(world: FarmWorld): WheatFieldView {
  const { geometries, materials, scene } = world;
  const assets = getWheatModelAssets(world);
  const positions = getWheatClumpPositions();
  const clumps = positions.map((p) => ({ x: p.x, z: p.z }));

  // Two plants per clump at a slight offset give the row a fuller silhouette.
  const plants = new THREE.InstancedMesh(
    assets.plantGeometry,
    assets.plantMaterial,
    clumps.length * 2,
  );
  plants.castShadow = true;
  plants.receiveShadow = true;
  const stubble = new THREE.InstancedMesh(
    geometries.cylinder,
    materials.cornSoil,
    clumps.length * 2,
  );
  stubble.castShadow = true;
  stubble.receiveShadow = true;
  scene.add(plants);
  scene.add(stubble);

  const handPickAnchor = new THREE.Group();
  scene.add(handPickAnchor);
  const handPick = createProgressBar(world, {
    parent: handPickAnchor,
    position: [0, 1.9, 0],
    width: 0.9,
    fillProgram: materials.star,
  });
  handPick.group.rotation.x = 0.7;

  clumps.forEach((clump, index) => {
    addInstance({
      mesh: plants,
      index: index * 2,
      position: [clump.x - 0.11, 0, clump.z + 0.04],
      scale: [
        WHEAT_FIELD_PLANT_SCALE,
        WHEAT_FIELD_PLANT_SCALE,
        WHEAT_FIELD_PLANT_SCALE,
      ],
      rotationY: 0.4 + (index % 5) * 0.5,
    });
    addInstance({
      mesh: plants,
      index: index * 2 + 1,
      position: [clump.x + 0.13, 0, clump.z - 0.06],
      scale: [
        WHEAT_FIELD_PLANT_SCALE * 0.85,
        WHEAT_FIELD_PLANT_SCALE * 0.92,
        WHEAT_FIELD_PLANT_SCALE * 0.85,
      ],
      rotationY: 2.1 + (index % 3) * 0.6,
    });
    addInstance({
      mesh: stubble,
      index: index * 2,
      position: [clump.x - 0.11, 0.14, clump.z + 0.04],
      scale: [0.09, 0.028, 0.09],
    });
    addInstance({
      mesh: stubble,
      index: index * 2 + 1,
      position: [clump.x + 0.13, 0.135, clump.z - 0.06],
      scale: [0.08, 0.027, 0.08],
    });
  });
  return { clumps, plants, stubble, handPick };
}

interface PlantSync {
  index: number;
  x: number;
  z: number;
  scale: number;
  rotationY: number;
  cut: boolean;
  elapsed: number;
}

function syncWheatPlant(view: WheatFieldView, plant: PlantSync): void {
  const { index, x, z, scale, rotationY, cut, elapsed } = plant;
  const size = scale * (cut ? WHEAT_FIELD_STUBBLE_SCALE : 1);
  addInstance({
    mesh: view.plants,
    index,
    position: [x, cut ? -2.5 : 0, z],
    scale: [size, size, size],
    rotationY,
  });
  const stubbleHeight = cut
    ? 0.028 + Math.sin(elapsed * 2 + index) * 0.002
    : 0.001;
  addInstance({
    mesh: view.stubble,
    index,
    position: [x, cut ? 0.14 : -2, z],
    scale: [cut ? 0.09 : 0.001, stubbleHeight, cut ? 0.09 : 0.001],
  });
}

export function syncWheatField(
  view: WheatFieldView,
  regrowTimers: readonly number[],
  elapsed: number,
  handPick: { ratio: number; target: number } | null = null,
): void {
  view.clumps.forEach((clump, clumpIndex) => {
    const cut = (regrowTimers[clumpIndex] ?? 0) > 0;
    const sway = cut ? 0 : Math.sin(elapsed * 1.8 + clump.x * 0.7) * 0.045;
    for (let plantIndex = 0; plantIndex < 2; plantIndex += 1) {
      const side = plantIndex === 0 ? -1 : 1;
      const scale = WHEAT_FIELD_PLANT_SCALE * (plantIndex === 0 ? 1 : 0.85);
      syncWheatPlant(view, {
        index: clumpIndex * 2 + plantIndex,
        x: clump.x + side * 0.12,
        z: clump.z - side * 0.05,
        scale,
        rotationY: sway + (plantIndex === 0 ? 0.4 : 2.1),
        cut,
        elapsed,
      });
    }
  });

  const target = handPick ? view.clumps[handPick.target] : undefined;
  if (!handPick || !target) {
    updateWorldBar(view.handPick, 0, 'fill', { state: 'idle' });
    return;
  }
  view.handPick.group.parent?.position.set(target.x, 0, target.z);
  updateWorldBar(view.handPick, handPick.ratio, 'fill', { elapsed });
}
