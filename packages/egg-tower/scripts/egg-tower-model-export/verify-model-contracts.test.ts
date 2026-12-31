import { verifyEggTowerModels } from './verify-model-contracts';

describe('Egg Tower GLB contracts', () => {
  it('parses every shipped model and preserves bounds, pivots, nodes and materials', async () => {
    await expect(verifyEggTowerModels()).resolves.toEqual([]);
  });
});
