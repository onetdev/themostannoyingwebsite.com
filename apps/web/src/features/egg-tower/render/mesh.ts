import * as THREE from 'three';
import type { Geometry } from './world';

export interface MeshOptions {
  parent: THREE.Object3D;
  geometry: Geometry;
  program: THREE.Material | THREE.Material[];
  position: [number, number, number];
  scale: [number, number, number];
  rotationY?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

/**
 * Adds a mesh to a parent Object3D. Shadows default on for solids so the farm
 * gets soft sun shadows without every builder opting in manually.
 */
export function addMesh(
  _renderer: THREE.WebGLRenderer | undefined | null,
  {
    parent,
    geometry,
    program,
    position,
    scale,
    rotationY = 0,
    castShadow = true,
    receiveShadow = true,
  }: MeshOptions,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, program);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.rotation.y = rotationY;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

export function disposeObject(root: THREE.Object3D): void {
  // Shared geometries and materials live on the world, so only per-object
  // textures (canvas sprites) and the render lists are released here. Objects
  // that create their own material mark it with `userData.eggTowerOwned`.
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      const material = object.material;
      const list = Array.isArray(material) ? material : [material];
      for (const entry of list) {
        const map = (entry as THREE.MeshBasicMaterial).map;
        map?.dispose?.();
        if (entry.userData?.eggTowerOwned === true) {
          entry.dispose();
        }
      }
    }
  });
  root.clear();
}

/** Enables shadow casting/receiving on an existing subtree. */
export function enableShadows(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
}
