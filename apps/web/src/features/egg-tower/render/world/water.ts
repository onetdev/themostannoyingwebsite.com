import * as THREE from 'three';
import type { SurfaceMap } from '../../game';

/**
 * Surrounding water plane below the island top. One large quad at
 * `WATER_LEVEL_Y`; its colour follows the sky palette through the shared fog
 * and scene background, so it reads as a calm sea around the diorama.
 *
 * Kept separate from the island mesh so the water can drift animate cheaply
 * (a single planar UV offset or shader uniform) without rebuilding terrain.
 */
export const WATER_LEVEL_Y = -0.4;
export const WATER_MARGIN = 80;

export interface WaterPlane {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
}

export function createWaterPlane(map: SurfaceMap): WaterPlane {
  const bounds = map.bounds;
  const width = bounds.maxTX - bounds.minTX + WATER_MARGIN * 2;
  const depth = bounds.maxTZ - bounds.minTZ + WATER_MARGIN * 2;
  const centerX = (bounds.minTX + bounds.maxTX) / 2;
  const centerZ = (bounds.minTZ + bounds.maxTZ) / 2;

  const geometry = new THREE.PlaneGeometry(width, depth, 1, 1);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#2f6f8f'),
    transparent: true,
    opacity: 0.95,
    depthWrite: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(centerX, WATER_LEVEL_Y, centerZ);
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  mesh.renderOrder = -1;
  return { mesh, material };
}

export function disposeWaterPlane(plane: WaterPlane): void {
  plane.mesh.geometry.dispose();
  plane.material.dispose();
}
