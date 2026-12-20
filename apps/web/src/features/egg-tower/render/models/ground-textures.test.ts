import { createGroundMaterials, getPathPatchMaterial } from './ground-textures';

describe('ground materials', () => {
  it('falls back to flat toon materials without a browser canvas', () => {
    const ground = createGroundMaterials();
    expect(ground.grass).toBeDefined();
    expect(ground.path).toBeDefined();
    expect(ground.path.map).toBeNull();
    // Node tests own the materials so disposeObject releases them safely.
    expect(ground.grass.userData.eggTowerOwned).toBe(true);
    expect(ground.path.userData.eggTowerOwned).toBe(true);
    expect(getPathPatchMaterial(ground, 2, 2)).toBe(ground.path);
  });
});
