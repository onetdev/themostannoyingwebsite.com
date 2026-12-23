import * as THREE from 'three';

/** Mesh materials expose `wireframe`; sprites and lines do not. */
function isWireframeCapable(
  material: THREE.Material,
): material is THREE.Material & { wireframe: boolean } {
  return 'wireframe' in material;
}

/**
 * Toggles wireframe-only rendering across a scene: mesh faces become
 * transparent so only triangle edges draw. Materials remember their original
 * `wireframe` value, so restoring never disturbs by-design wire materials
 * (such as the coop fence mesh). Sprite and line materials have no `wireframe`
 * property and are left untouched.
 */
export class WireframeToggler {
  private readonly root: THREE.Object3D;
  /** Original `wireframe` value per material the toggler has switched. */
  private readonly originals = new WeakMap<THREE.Material, boolean>();
  private enabled = false;

  constructor(root: THREE.Object3D) {
    this.root = root;
  }

  /**
   * Applies the latest cheat state. While enabled the traversal runs every
   * call so materials created afterwards (async GLB loads, new buildings) are
   * picked up; once disabled it restores originals once and stops.
   */
  sync(wireframe: boolean): void {
    if (!wireframe && !this.enabled) {
      return;
    }
    this.enabled = wireframe;
    this.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) {
        return;
      }
      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (const material of materials) {
        if (isWireframeCapable(material)) {
          this.apply(material, wireframe);
        }
      }
    });
  }

  private apply(
    material: THREE.Material & { wireframe: boolean },
    wireframe: boolean,
  ): void {
    if (wireframe) {
      if (!this.originals.has(material)) {
        this.originals.set(material, material.wireframe === true);
      }
      material.wireframe = true;
      return;
    }
    const original = this.originals.get(material);
    if (original === undefined) {
      return;
    }
    material.wireframe = original;
    this.originals.delete(material);
  }
}
