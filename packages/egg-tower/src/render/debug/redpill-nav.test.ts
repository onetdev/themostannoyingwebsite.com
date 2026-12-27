import * as THREE from 'three';
import { createInitialState } from '../../game';
import { createRedpillNavLayer } from './redpill-nav';

describe('redpill nav permission layer', () => {
  it('fills one instance per surface cell with permission colours', () => {
    const parent = new THREE.Group();
    const layer = createRedpillNavLayer(parent, 5000);
    const state = createInitialState();
    layer.rebuild(state);
    expect(layer.mesh.count).toBeGreaterThan(500);
    // Walkable grass cells should be green-tinted.
    const color = new THREE.Color();
    layer.mesh.getColorAt(0, color);
    expect(color.g).toBeGreaterThan(color.r);
  });

  it('does not rebuild when the permission grid is unchanged', () => {
    const parent = new THREE.Group();
    const layer = createRedpillNavLayer(parent, 5000);
    const state = createInitialState();
    layer.rebuild(state);
    const initialCount = layer.mesh.count;
    // Same state again -> signature matches, no change.
    layer.rebuild({ ...state });
    expect(layer.mesh.count).toBe(initialCount);
  });

  it('replaces the layer mesh into the parent and hides by default', () => {
    const parent = new THREE.Group();
    const layer = createRedpillNavLayer(parent, 100);
    expect(parent.children).toContain(layer.mesh);
    expect(layer.mesh.visible).toBe(false);
  });
});
