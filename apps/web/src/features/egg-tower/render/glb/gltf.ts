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

/**
 * Cache-busting revision appended to every GLB URL. `/assets/*` is served with
 * a one-year immutable cache, so re-exported models at the same path would be
 * hidden behind already-cached responses. Bump this whenever models are
 * re-exported from `assets-src/egg-tower/models.blend` with `models:export`.
 */
export const GLB_MODEL_VERSION = '8';

export interface LoadedGltfModel {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  dispose(): void;
}

export interface GltfInstance {
  scene: THREE.Group;
  /** Releases this instance; the shared prototype is disposed once unused. */
  release(): void;
}

interface CacheEntry {
  promise: Promise<LoadedGltfModel>;
  refs: number;
  settled: LoadedGltfModel | null;
}

const cache = new Map<string, CacheEntry>();
const loader = new GLTFLoader();
let sharedGradientMap: THREE.DataTexture | null = null;

function getToonGradientMap(): THREE.DataTexture {
  if (!sharedGradientMap) {
    const data = new Uint8Array([110, 180, 255]);
    const texture = new THREE.DataTexture(
      data,
      data.length,
      1,
      THREE.RedFormat,
    );
    texture.minFilter = THREE.NearestFilter;
    texture.magFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    sharedGradientMap = texture;
  }
  return sharedGradientMap;
}

/**
 * GLBs are exported with `MeshStandardMaterial` (glTF's PBR material), but
 * the farm renders with banded `MeshToonMaterial`. Convert standard meshes to
 * toon on load (sharing one gradient map) so loaded models match the
 * procedural palette lighting.
 */
function convertToToon(root: THREE.Object3D): void {
  const replaced = new Map<THREE.Material, THREE.Material>();
  const convert = (material: THREE.Material): THREE.Material => {
    const existing = replaced.get(material);
    if (existing) {
      return existing;
    }
    if (!(material instanceof THREE.MeshStandardMaterial)) {
      replaced.set(material, material);
      return material;
    }
    const toon = new THREE.MeshToonMaterial({
      name: material.name,
      color: material.color.clone(),
      map: material.map,
      vertexColors: material.vertexColors,
      transparent: material.transparent,
      opacity: material.opacity,
      side: material.side,
      depthWrite: material.depthWrite,
      depthTest: material.depthTest,
      gradientMap: getToonGradientMap(),
    });
    replaced.set(material, toon);
    return toon;
  };
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    if (Array.isArray(object.material)) {
      object.material = object.material.map(convert);
    } else if (object.material) {
      object.material = convert(object.material);
    }
  });
}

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
  return `${GLB_MODEL_BASE_PATH}/${name}?v=${GLB_MODEL_VERSION}`;
}

function loadEntry(url: string): CacheEntry {
  const existing = cache.get(url);
  if (existing) {
    return existing;
  }
  const entry: CacheEntry = {
    refs: 0,
    settled: null,
    promise: Promise.resolve() as unknown as Promise<LoadedGltfModel>,
  };
  entry.promise = loader.loadAsync(url).then((gltf) => {
    const scene = gltf.scene as THREE.Group;
    convertToToon(scene);
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    const model: LoadedGltfModel = {
      scene,
      animations: gltf.animations ?? [],
      dispose: () => disposeGltfScene(scene),
    };
    entry.settled = model;
    return model;
  });
  cache.set(url, entry);
  return entry;
}

/**
 * Loads a GLB from the route's public asset folder. Results are cached per
 * path for the lifetime of the page; a failed load rejects so callers can
 * keep their procedural fallback.
 */
export function loadGltfModel(name: string): Promise<LoadedGltfModel> {
  return loadEntry(modelUrl(name)).promise;
}

/**
 * Reserves a cloned instance of a cached GLB for one runtime slot. Clones
 * share geometry/materials with the cached prototype; call `release()` when
 * the slot unmounts so the prototype (and its GPU buffers) can be disposed
 * once no instance needs it.
 */
export async function acquireGltfModel(name: string): Promise<GltfInstance> {
  const url = modelUrl(name);
  const entry = loadEntry(url);
  entry.refs += 1;
  let released = false;
  const release = () => {
    if (released) {
      return;
    }
    released = true;
    entry.refs = Math.max(0, entry.refs - 1);
    if (entry.refs === 0) {
      if (cache.get(url) === entry) {
        cache.delete(url);
      }
      entry.settled?.dispose();
    }
  };
  try {
    const model = await entry.promise;
    return { scene: model.scene.clone(true), release };
  } catch (error) {
    release();
    throw error;
  }
}

export function clearGltfModelCache(): void {
  for (const entry of cache.values()) {
    entry.settled?.dispose();
  }
  cache.clear();
}
