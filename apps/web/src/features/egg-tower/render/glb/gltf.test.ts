import * as THREE from 'three';
import {
  acquireGltfModel,
  clearGltfModelCache,
  GLB_MODEL_BASE_PATH,
  GLB_MODEL_VERSION,
  loadGltfModel,
} from './gltf';

let mockLoad: jest.Mock;

jest.mock('three/addons/loaders/GLTFLoader.js', () => ({
  GLTFLoader: jest.fn(() => ({
    loadAsync: (...args: unknown[]) => mockLoad(...args),
  })),
}));

function makeGltfScene() {
  const scene = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    name: 'barn',
    color: '#b23a2e',
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
  scene.add(mesh);
  return { scene, material, mesh };
}

describe('egg tower GLB model loader', () => {
  beforeEach(() => {
    mockLoad = jest.fn();
    mockLoad.mockReset();
    clearGltfModelCache();
  });

  it('loads models from the route public asset folder and caches them', async () => {
    const { scene } = makeGltfScene();
    mockLoad.mockResolvedValue({ scene, animations: [], parser: {} });

    const first = await loadGltfModel('worker.glb');
    const second = await loadGltfModel('worker.glb');

    expect(mockLoad).toHaveBeenCalledTimes(1);
    expect(mockLoad).toHaveBeenCalledWith(
      `${GLB_MODEL_BASE_PATH}/worker.glb?v=${GLB_MODEL_VERSION}`,
    );
    expect(second).toBe(first);
    expect(first.scene).toBe(scene);
  });

  it('converts standard GLB materials to toon and enables shadows', async () => {
    const { scene, mesh } = makeGltfScene();
    mockLoad.mockResolvedValue({ scene, animations: [], parser: {} });

    const model = await loadGltfModel('barn-l1.glb');
    const material = (mesh as THREE.Mesh).material as THREE.Material;
    expect(material).toBeInstanceOf(THREE.MeshToonMaterial);
    expect(material.name).toBe('barn');
    expect((material as THREE.MeshToonMaterial).gradientMap).not.toBeNull();
    expect(model.scene.children[0]).toBe(mesh);
    expect(mesh.castShadow).toBe(true);
    expect(mesh.receiveShadow).toBe(true);
  });

  it('rejects when a model is missing so callers can leave the slot empty', async () => {
    mockLoad.mockRejectedValue(new Error('missing'));
    await expect(loadGltfModel('missing.glb')).rejects.toThrow('missing');
  });

  it('shares cached prototypes across acquired clones and releases them once unused', async () => {
    const { scene } = makeGltfScene();
    mockLoad.mockResolvedValue({ scene, animations: [], parser: {} });

    const first = await acquireGltfModel('barn-l1.glb');
    const second = await acquireGltfModel('barn-l1.glb');
    expect(mockLoad).toHaveBeenCalledTimes(1);
    expect(first.scene).not.toBe(second.scene);
    expect(first.scene.children).toHaveLength(1);
    expect(second.scene.children).toHaveLength(1);
    expect(first.scene.children[0]).not.toBe(second.scene.children[0]);

    first.release();
    expect(scene.children[0]).toBeDefined();
    second.release();
    // Releasing the last instance clears the cache so a later acquire reloads.
    const third = await acquireGltfModel('barn-l1.glb');
    expect(mockLoad).toHaveBeenCalledTimes(2);
    third.release();
  });

  it('releases the reservation when acquiring fails', async () => {
    mockLoad.mockRejectedValue(new Error('offline'));
    await expect(acquireGltfModel('barn-l1.glb')).rejects.toThrow('offline');
    mockLoad.mockResolvedValue({
      scene: makeGltfScene().scene,
      animations: [],
      parser: {},
    });
    await expect(acquireGltfModel('barn-l1.glb')).resolves.toBeDefined();
    expect(mockLoad).toHaveBeenCalledTimes(2);
  });
});
