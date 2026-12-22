import * as THREE from 'three';
import { FARM_PATH_PATCHES } from '../../game';
import { createFarmWorld } from '../core/world';
import { createStaticEnvironment } from './environment';

function flatGroundMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (
      object instanceof THREE.Mesh &&
      object.rotation.x === -Math.PI / 2 &&
      object.position.y <= 0.01
    ) {
      meshes.push(object);
    }
  });
  return meshes;
}

describe('static environment ground', () => {
  it('paints dirt paths into the single ground mesh instead of extra strips', () => {
    const world = createFarmWorld(null);
    const environment = createStaticEnvironment(world);

    const groundMaterial = world.materials.grass;
    expect(groundMaterial.name).toBe('ground');
    // Node has no 2D canvas, so the baked material falls back to flat grass.
    expect(groundMaterial.map).toBeNull();

    // Ground, pavement, road and wheat-field soil are the only flat meshes at
    // ground level; the old per-patch dirt strips no longer exist.
    const flats = flatGroundMeshes(world.scene);
    expect(flats).toHaveLength(4);
    expect(
      flats.filter((mesh) => mesh.material === groundMaterial),
    ).toHaveLength(1);
    for (const patch of FARM_PATH_PATCHES) {
      expect(
        flats.some(
          (mesh) =>
            Math.abs(mesh.position.x - patch.x) < 1e-6 &&
            Math.abs(mesh.position.z - patch.z) < 1e-6 &&
            mesh.position.y > 0.001,
        ),
      ).toBe(false);
    }
    expect(environment.duck).toBeInstanceOf(THREE.Group);
    world.dispose();
  });
});
