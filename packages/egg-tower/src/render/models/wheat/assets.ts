import * as THREE from 'three';
import { createToonGradientMap } from '#/render/core/materials';
import type { FarmWorld } from '#/render/core/world';
import { createWheatPlantGeometry, createWheatSheafGeometry } from './geometry';

const toonGradientMap = createToonGradientMap();

export interface WheatModelAssets {
  plantGeometry: THREE.BufferGeometry;
  plantMaterial: THREE.MeshToonMaterial;
  sheafGeometry: THREE.BufferGeometry;
  sheafMaterial: THREE.MeshToonMaterial;
}

function createToonMaterial(): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color: '#ffffff',
    name: 'wheatModel',
    vertexColors: true,
    gradientMap: toonGradientMap,
    side: THREE.DoubleSide,
  });
}

const WHEAT_ASSETS_KEY = Symbol('wheat-model-assets');

type WorldWithWheat = FarmWorld & { [WHEAT_ASSETS_KEY]?: WheatModelAssets };

export function getWheatModelAssets(world: FarmWorld): WheatModelAssets {
  const store = world as WorldWithWheat;
  if (!store[WHEAT_ASSETS_KEY]) {
    store[WHEAT_ASSETS_KEY] = {
      plantGeometry: createWheatPlantGeometry(),
      plantMaterial: createToonMaterial(),
      sheafGeometry: createWheatSheafGeometry(),
      sheafMaterial: createToonMaterial(),
    };
  }
  return store[WHEAT_ASSETS_KEY] as WheatModelAssets;
}

/** A single carried wheat sheaf mesh for the worker's stack. */
export function createWheatSheafMesh(world: FarmWorld): THREE.Mesh {
  const assets = getWheatModelAssets(world);
  const mesh = new THREE.Mesh(assets.sheafGeometry, assets.sheafMaterial);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
