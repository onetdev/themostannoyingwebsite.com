import * as THREE from 'three';
import { createFarmWorld } from '#/render/core/world';
import { createDataCenter, syncDataCenter } from './datacenter';

function makeView() {
  const world = createFarmWorld(null);
  return { world, view: createDataCenter(world) };
}

function addWindow(parent: THREE.Object3D): THREE.Mesh {
  const window = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.1, 0.1),
    new THREE.MeshToonMaterial({ name: 'datacenterGlassLit' }),
  );
  parent.add(window);
  return window;
}

describe('data center view', () => {
  it('hides the lot until a level is built and is empty scaffolding', () => {
    const { world, view } = makeView();
    expect(view.root.children).toHaveLength(0);
    expect(view.windows).toEqual([]);
    expect(view.beacon).toBeNull();
    syncDataCenter(view, 0, 0, 0);
    expect(view.root.visible).toBe(false);
    syncDataCenter(view, 1, 0, 0);
    expect(view.root.visible).toBe(true);
    world.dispose();
  });

  it('blinks bound lit windows with independent phases', () => {
    const { world, view } = makeView();
    const first = addWindow(view.root);
    const second = addWindow(view.root);
    view.windows = [first, second];
    syncDataCenter(view, 1, 0, 0);
    const atZero = view.windows.map((window) => window.visible);
    syncDataCenter(view, 1, 0.37, 0);
    const later = view.windows.map((window) => window.visible);
    expect(later).not.toEqual(atZero);
    syncDataCenter(view, 0, 0.37, 0);
    expect(view.root.visible).toBe(false);
    world.dispose();
  });

  it('blinks the beacon only when all strips are built', () => {
    const { world, view } = makeView();
    const beacon = addWindow(view.root);
    view.beacon = beacon;
    syncDataCenter(view, 4, 0, 1);
    expect(beacon.visible).toBe(false);
    syncDataCenter(view, 5, 0, 1);
    const shown = beacon.visible;
    syncDataCenter(view, 5, 1.25, 1);
    expect(beacon.visible).not.toBe(shown);
    world.dispose();
  });
});
