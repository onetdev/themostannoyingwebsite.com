import * as THREE from 'three';

export interface CanvasSprite {
  texture: THREE.CanvasTexture;
  material: THREE.MeshBasicMaterial;
  canvas: HTMLCanvasElement;
  lastDrawKey: string | null;
}

export function createCanvasSprite(
  _gl: unknown,
  canvas: HTMLCanvasElement,
): CanvasSprite {
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = true;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
  });
  return { texture, material, canvas, lastDrawKey: null };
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
  sprite.material.dispose();
  sprite.texture.dispose();
}
