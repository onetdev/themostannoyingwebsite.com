import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * GLB asset pipeline for the farm.
 *
 * Convention for authored models under `public/assets/egg-tower/models/`:
 * - 1 unit = 1 world unit, +Z is the model's forward direction, origin at the
 *   feet/base of the object.
 * - Files live beside the route's other public assets so they only fetch when
 *   the lazy EggTowerScene mounts and asks for them.
 * - Models are optional: callers keep their procedural builder as the
 *   immediate/fallback representation and swap in the loaded scene when ready.
 */
export const GLB_MODEL_BASE_PATH = '/assets/egg-tower/models';

export interface LoadedGltfModel {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  dispose(): void;
}

const cache = new Map<string, Promise<LoadedGltfModel>>();
const loader = new GLTFLoader();

function disposeGltfScene(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    geometries.add(object.geometry);
    if (Array.isArray(object.material)) {
      for (const entry of object.material) {
        materials.add(entry);
      }
    } else if (object.material) {
      materials.add(object.material);
    }
  });
  for (const geometry of geometries) {
    geometry.dispose();
  }
  for (const material of materials) {
    material.dispose();
  }
}

function modelUrl(name: string): string {
  return `${GLB_MODEL_BASE_PATH}/${name}`;
}

/**
 * Loads a GLB from the route's public asset folder. Results are cached per
 * path for the lifetime of the page; a failed load rejects so callers can
 * keep their procedural fallback.
 */
export function loadGltfModel(name: string): Promise<LoadedGltfModel> {
  const url = modelUrl(name);
  const existing = cache.get(url);
  if (existing) {
    return existing;
  }
  const promise = loader.loadAsync(url).then((gltf) => {
    const scene = gltf.scene as THREE.Group;
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    return {
      scene,
      animations: gltf.animations ?? [],
      dispose: () => disposeGltfScene(scene),
    };
  });
  cache.set(url, promise);
  return promise;
}

export function clearGltfModelCache(): void {
  cache.clear();
}
