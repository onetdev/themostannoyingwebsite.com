export const SPRITE_POSITIONS = new Float32Array([
  -0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0,
]);

// Match the position order (bottom-left, bottom-right, top-right, top-left)
// so textures upload upright with Texture's default flipY behavior.
export const SPRITE_UVS = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
