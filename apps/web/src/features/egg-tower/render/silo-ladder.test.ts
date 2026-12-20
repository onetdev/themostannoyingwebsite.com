import * as THREE from 'three';
import { createFarmWorld } from './core/world';
import { createSilo, syncSilo } from './models/buildings-farm';

describe('silo ladder', () => {
  it('sits flush against the silo cylinder wall', () => {
    const world = createFarmWorld(null);
    const view = createSilo(world);
    // The scaled cylinder body (0.74) has radius 0.65; ladder rails must hug it.
    const body = view.root.children[0];
    if (!body) throw new Error('expected silo body');
    view.root.updateMatrixWorld(true);
    const rails: THREE.Box3[] = [];
    const collectRails = (root: THREE.Object3D) => {
      root.traverse((child) => {
        if (
          child instanceof THREE.Mesh &&
          child.scale.y > 0.5 &&
          child.scale.x < 0.1
        ) {
          rails.push(new THREE.Box3().setFromObject(child));
        }
      });
    };
    collectRails(body);
    expect(rails.length).toBeGreaterThanOrEqual(2);
    const siloX = view.root.position.x;
    const wallX = siloX - 0.65 * 0.74;
    for (const rail of rails) {
      const centerX = (rail.min.x + rail.max.x) / 2;
      expect(Math.abs(centerX - wallX)).toBeLessThan(0.15);
    }
    world.dispose();
  });

  it('grows one height tier per silo level and hides the roof until level 3', () => {
    const world = createFarmWorld(null);
    const view = createSilo(world);
    expect(view.tiers).toHaveLength(3);
    syncSilo(view, true, 0, 1);
    expect(view.tiers.map((tier) => tier.visible)).toEqual([
      true,
      false,
      false,
    ]);
    const levelOneHeight = () => {
      view.root.updateMatrixWorld(true);
      const box = new THREE.Box3();
      for (const tier of view.tiers) {
        if (tier.visible) box.expandByObject(tier);
      }
      return box.getSize(new THREE.Vector3()).y;
    };
    const one = levelOneHeight();
    syncSilo(view, true, 0, 2);
    expect(view.tiers.map((tier) => tier.visible)).toEqual([true, true, false]);
    const two = levelOneHeight();
    syncSilo(view, true, 0, 3);
    expect(view.tiers.map((tier) => tier.visible)).toEqual([true, true, true]);
    const three = levelOneHeight();
    expect(two).toBeGreaterThan(one);
    expect(three).toBeGreaterThan(two);
    world.dispose();
  });
});
