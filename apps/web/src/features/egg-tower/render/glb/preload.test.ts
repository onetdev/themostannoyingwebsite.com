import { loadGltfModel } from './gltf';
import { GLB_MODEL_NAMES } from './model-names';
import { preloadGltfModels } from './preload';

jest.mock('./gltf', () => ({
  loadGltfModel: jest.fn(),
}));

const mockLoad = loadGltfModel as jest.Mock;

describe('preloadGltfModels', () => {
  beforeEach(() => {
    mockLoad.mockReset();
    mockLoad.mockResolvedValue({ scene: {}, dispose: jest.fn() });
  });

  it('loads every model name and reports progress once per model', async () => {
    const progress: { done: number; total: number }[] = [];
    const result = await preloadGltfModels((entry) => progress.push(entry));

    expect(result.failed).toEqual([]);
    expect(mockLoad).toHaveBeenCalledTimes(GLB_MODEL_NAMES.length);
    for (const name of GLB_MODEL_NAMES) {
      expect(mockLoad).toHaveBeenCalledWith(name);
    }
    expect(progress).toHaveLength(GLB_MODEL_NAMES.length);
    expect(progress.at(-1)).toMatchObject({ done: GLB_MODEL_NAMES.length });
  });

  it('collects failures without aborting the remaining models', async () => {
    mockLoad.mockImplementation(async (name: string) => {
      if (name === GLB_MODEL_NAMES[0]) {
        throw new Error('missing');
      }
      return { scene: {}, dispose: jest.fn() };
    });

    const result = await preloadGltfModels();
    expect(result.failed).toEqual([GLB_MODEL_NAMES[0]]);
    expect(mockLoad).toHaveBeenCalledTimes(GLB_MODEL_NAMES.length);
  });
});
