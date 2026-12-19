import { SPRITE_POSITIONS, SPRITE_UVS } from './sprite-geometry';

describe('sprite geometry', () => {
  it('keeps UVs aligned with the quad corners so labels render upright', () => {
    const corners = [
      { position: [-0.5, -0.5], uv: [0, 0] },
      { position: [0.5, -0.5], uv: [1, 0] },
      { position: [0.5, 0.5], uv: [1, 1] },
      { position: [-0.5, 0.5], uv: [0, 1] },
    ];

    corners.forEach((corner, index) => {
      expect(SPRITE_POSITIONS[index * 3]).toBe(corner.position[0]);
      expect(SPRITE_POSITIONS[index * 3 + 1]).toBe(corner.position[1]);
      expect(SPRITE_UVS[index * 2]).toBe(corner.uv[0]);
      expect(SPRITE_UVS[index * 2 + 1]).toBe(corner.uv[1]);
    });
  });
});
