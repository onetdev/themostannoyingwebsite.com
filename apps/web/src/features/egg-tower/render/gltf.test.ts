import * as THREE from 'three';
import {
  clearGltfModelCache,
  GLB_MODEL_BASE_PATH,
  loadGltfModel,
} from './gltf';

let mockLoad: jest.Mock;

jest.mock('three/addons/loaders/GLTFLoader.js', () => ({
  GLTFLoader: jest.fn(() => ({
    loadAsync: (...args: unknown[]) => mockLoad(...args),
  })),
}));

describe('egg tower GLB model loader', () => {
  beforeEach(() => {
    mockLoad = jest.fn();
    mockLoad.mockReset();
    clearGltfModelCache();
  });

  it('loads models from the route public asset folder and caches them', async () => {
    const scene = new THREE.Group();
    scene.add(new THREE.Mesh());
    mockLoad.mockResolvedValue({
      scene,
      animations: [],
    });

    const first = await loadGltfModel('worker.glb');
    const second = await loadGltfModel('worker.glb');

    expect(mockLoad).toHaveBeenCalledTimes(1);
    expect(mockLoad).toHaveBeenCalledWith(`${GLB_MODEL_BASE_PATH}/worker.glb`);
    expect(second).toBe(first);
    expect(first.scene).toBe(scene);
  });

  it('rejects so callers can keep their procedural fallback', async () => {
    mockLoad.mockRejectedValue(new Error('missing'));
    await expect(loadGltfModel('missing.glb')).rejects.toThrow('missing');
  });
});
