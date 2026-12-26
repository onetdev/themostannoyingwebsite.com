import * as THREE from 'three';
import {
  createWheatPlantGeometry,
  createWheatSheafGeometry,
} from './corn-model';

describe('egg tower wheat models', () => {
  it('builds a standing wheat plant with leaves, tassel and an ear', () => {
    const geometry = createWheatPlantGeometry();
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    expect(box).not.toBeNull();
    if (!box) return;
    expect(box.min.y).toBeGreaterThan(-0.15);
    expect(box.min.y).toBeLessThan(0.15);
    expect(box.max.y).toBeGreaterThan(1.5);
    expect(box.max.x - box.min.x).toBeGreaterThan(0.7);
    const positions = geometry.getAttribute('position');
    expect(positions.count).toBeGreaterThan(200);
    const colors = geometry.getAttribute('color');
    expect(colors.count).toBe(positions.count);
    geometry.dispose();
  });

  it('builds a husked wheat sheaf centered on the origin', () => {
    const geometry = createWheatSheafGeometry();
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    expect(box).not.toBeNull();
    if (!box) return;
    const height = box.max.y - box.min.y;
    const width = box.max.x - box.min.x;
    expect(height).toBeGreaterThan(0.4);
    expect(width).toBeGreaterThan(0.15);
    expect(height).toBeGreaterThan(width);
    expect(
      new THREE.Vector3()
        .addVectors(box.min, box.max)
        .multiplyScalar(0.5)
        .length(),
    ).toBeLessThan(0.15);
    geometry.dispose();
  });
});
