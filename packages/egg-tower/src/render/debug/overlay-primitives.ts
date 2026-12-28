import * as THREE from 'three';
import { renderConfig } from '#/config';
import { addMesh } from '#/render/core/mesh';
import type { FarmWorld } from '#/render/core/world';
import {
  HATCH_TILE,
  HATCH_Y,
  LINE_HEIGHT,
  LINE_THICKNESS,
  LINE_Y,
  type ObstacleBox,
  type ObstacleHatch,
} from './overlay-types';

export function createBoxOutline(
  world: FarmWorld,
  parent: THREE.Group,
  color: THREE.Material,
): ObstacleBox {
  const { gl, geometries } = world;
  const make = () =>
    addMesh(gl, {
      parent,
      geometry: geometries.box,
      program: color,
      position: [0, LINE_Y, 0],
      scale: [0.01, LINE_HEIGHT, LINE_THICKNESS],
    });
  return { meshes: [make(), make(), make(), make()] };
}

export function setBoxOutline(
  box: ObstacleBox,
  rect: { minX: number; maxX: number; minZ: number; maxZ: number },
): void {
  const { minX, maxX, minZ, maxZ } = rect;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const width = Math.max(0.02, maxX - minX);
  const depth = Math.max(0.02, maxZ - minZ);
  const [north, south, west, east] = box.meshes;
  north?.position.set(cx, LINE_Y, minZ);
  north?.scale.set(width + LINE_THICKNESS, LINE_HEIGHT, LINE_THICKNESS);
  south?.position.set(cx, LINE_Y, maxZ);
  south?.scale.set(width + LINE_THICKNESS, LINE_HEIGHT, LINE_THICKNESS);
  west?.position.set(minX, LINE_Y, cz);
  west?.scale.set(LINE_THICKNESS, LINE_HEIGHT, depth);
  east?.position.set(maxX, LINE_Y, cz);
  east?.scale.set(LINE_THICKNESS, LINE_HEIGHT, depth);
}

export function setBoxOutlineVisible(box: ObstacleBox, visible: boolean): void {
  for (const mesh of box.meshes) {
    mesh.visible = visible;
  }
}

/**
 * Repeating diagonal-stripe canvas texture used to hatch unwalkable building
 * footprints in the redpill debug overlay. Transparent between the stripes so
 * the building silhouette stays readable underneath.
 */
function createHatchTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(224, 69, 58, 0.78)';
    ctx.lineWidth = 9;
    // Two parallel diagonal strikes wrap seamlessly around the tile.
    ctx.beginPath();
    ctx.moveTo(-size / 2, size * 1.5);
    ctx.lineTo(size * 1.5, -size / 2);
    ctx.moveTo(-size / 2, size * 0.5);
    ctx.lineTo(size * 0.5, -size / 2);
    ctx.moveTo(size * 0.5, size * 1.5);
    ctx.lineTo(size * 1.5, size * 0.5);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createObstacleHatch(
  world: FarmWorld,
  parent: THREE.Group,
): ObstacleHatch {
  const { geometries } = world;
  const texture = createHatchTexture();
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  material.userData.eggTowerOwned = true;
  // Reuse the unit ground plane rotated flat; scale to each footprint.
  const mesh = new THREE.Mesh(geometries.ground, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, HATCH_Y, 0);
  mesh.visible = false;
  mesh.renderOrder = 1;
  parent.add(mesh);
  // Keep the material on the mesh so `mesh.material.dispose()` runs on clear.
  return { mesh, texture };
}

export function setObstacleHatch(
  hatch: ObstacleHatch,
  rect: { minX: number; maxX: number; minZ: number; maxZ: number },
): void {
  const width = Math.max(0.02, rect.maxX - rect.minX);
  const depth = Math.max(0.02, rect.maxZ - rect.minZ);
  const cx = (rect.minX + rect.maxX) / 2;
  const cz = (rect.minZ + rect.maxZ) / 2;
  hatch.mesh.position.set(cx, HATCH_Y, cz);
  hatch.mesh.scale.set(
    width / renderConfig.world.groundWidth,
    depth / renderConfig.world.groundDepth,
    1,
  );
  hatch.texture.repeat.set(
    Math.max(1, Math.round(width / HATCH_TILE)),
    Math.max(1, Math.round(depth / HATCH_TILE)),
  );
  hatch.texture.needsUpdate = true;
}
