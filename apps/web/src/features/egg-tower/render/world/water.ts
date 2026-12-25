import * as THREE from 'three';
import type { SurfaceMap } from '../../game';
import { ISLAND_HEIGHT } from './island';

/**
 * Surrounding water plane around the island. One large quad positioned at the
 * island's base (`-ISLAND_HEIGHT`) so the full 2-unit slab wall is visible
 * above the waterline — the island reads as a floating diorama block, not a
 * flat map with a thin lip.
 *
 * Kept separate from the island mesh so the water can drift animate cheaply
 * (a single planar UV offset or shader uniform) without rebuilding terrain.
 */
/**
 * Water sits just below the island's base so the whole 2-unit slab wall shows
 * and the block reads as floating above the sea.
 */
export const WATER_LEVEL_Y = -(ISLAND_HEIGHT + 0.35);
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
