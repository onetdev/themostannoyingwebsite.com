import * as THREE from 'three';
import { createSilo } from './buildings-farm';
import { createFarmWorld } from './world';

describe('silo ladder', () => {
  it('sits flush against the silo cylinder wall', () => {
    const world = createFarmWorld(null);
    const view = createSilo(world);
    // The scaled cylinder body (0.74) has radius 0.65; ladder rails must hug it.
    const body = view.root.children[0];
    if (!body) throw new Error('expected silo body');
    view.root.updateMatrixWorld(true);
    const rails: THREE.Box3[] = [];
    body.children.forEach((child) => {
      if (
        child instanceof THREE.Mesh &&
        child.scale.y > 2 &&
        child.scale.x < 0.1
      ) {
        rails.push(new THREE.Box3().setFromObject(child));
      }
    });
    expect(rails.length).toBeGreaterThanOrEqual(2);
    const siloX = view.root.position.x;
    const wallX = siloX - 0.65 * 0.74;
    for (const rail of rails) {
      const centerX = (rail.min.x + rail.max.x) / 2;
      expect(Math.abs(centerX - wallX)).toBeLessThan(0.15);
    }
    world.dispose();
  });
});
