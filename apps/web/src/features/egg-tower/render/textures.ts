import { type OGLRenderingContext, Program, Texture } from 'ogl';
import { SPRITE_FRAGMENT_SHADER, SPRITE_VERTEX_SHADER } from './shaders';

export interface CanvasSprite {
  texture: Texture;
  program: Program;
  canvas: HTMLCanvasElement;
  lastDrawKey: string | null;
}

export function createCanvasSprite(
  gl: OGLRenderingContext,
  canvas: HTMLCanvasElement,
): CanvasSprite {
  const texture = new Texture(gl, {
    image: canvas,
    generateMipmaps: false,
    minFilter: gl.LINEAR,
    magFilter: gl.LINEAR,
    premultiplyAlpha: false,
    flipY: true,
  });
  const program = new Program(gl, {
    vertex: SPRITE_VERTEX_SHADER,
    fragment: SPRITE_FRAGMENT_SHADER,
    uniforms: { uMap: { value: texture } },
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });
  return { texture, program, canvas, lastDrawKey: null };
}

export function refreshCanvasSprite(
  sprite: CanvasSprite,
  draw: () => void,
  drawKey: string,
): void {
  if (sprite.lastDrawKey === drawKey) {
    return;
  }
  draw();
  sprite.texture.needsUpdate = true;
  sprite.lastDrawKey = drawKey;
}

export function disposeCanvasSprite(sprite: CanvasSprite): void {
  sprite.program.remove();
  sprite.texture.gl.deleteTexture(sprite.texture.texture);
}
