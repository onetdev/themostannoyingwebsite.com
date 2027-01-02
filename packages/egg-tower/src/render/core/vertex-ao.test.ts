import * as THREE from 'three';
import {
  applyHeightVertexAO,
  ensureVertexColor,
  multiplyVertexShade,
} from './vertex-ao';

describe('procedural vertex AO helpers', () => {
  it('darkens the bottom of a unit box and leaves the top at full brightness', () => {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    applyHeightVertexAO(geometry, { floor: 0.5 });

    const position = geometry.getAttribute('position');
    const color = geometry.getAttribute('color');
    let bottomMin = 1;
    let topMin = 1;
    for (let index = 0; index < position.count; index += 1) {
      const shade = color.getX(index);
      if (position.getY(index) < 0) {
        bottomMin = Math.min(bottomMin, shade);
      } else {
        topMin = Math.min(topMin, shade);
      }
    }
    expect(bottomMin).toBeCloseTo(0.5, 5);
    expect(topMin).toBeCloseTo(1, 5);
    geometry.dispose();
  });

  it('preserves authored vertex colors and multiplies extra shade in', () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0], 3),
    );
    geometry.setAttribute(
      'color',
      new THREE.Float32BufferAttribute([1, 0.5, 0.25, 1, 0.5, 0.25], 3),
    );

    multiplyVertexShade(geometry, (_index, point) => (point.y > 0 ? 1 : 0.5));

    const color = geometry.getAttribute('color');
    expect(color.getX(0)).toBeCloseTo(0.5, 5);
    expect(color.getY(0)).toBeCloseTo(0.25, 5);
    expect(color.getX(1)).toBeCloseTo(1, 5);
    geometry.dispose();
  });

  it('gives a geometry without color an all-white attribute for vertex-colored materials', () => {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const color = ensureVertexColor(geometry);
    for (let index = 0; index < color.count; index += 1) {
      expect(color.getX(index)).toBe(1);
      expect(color.getY(index)).toBe(1);
      expect(color.getZ(index)).toBe(1);
    }
    geometry.dispose();
  });
});
