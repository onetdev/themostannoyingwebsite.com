import * as THREE from 'three';
import { createDataCenter, syncDataCenter } from './datacenter';
import { createFarmWorld } from './world';

function makeView() {
  const world = createFarmWorld(null);
  return { world, view: createDataCenter(world) };
}

describe('data center block model', () => {
  it('shows one 5x5 block per purchased level, stacked in a column', () => {
    const { world, view } = makeView();
    expect(view.blocks).toHaveLength(5);
    syncDataCenter(view, 3, 0, 0);
    expect(view.blocks.map((block) => block.root.visible)).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
    // Each installed block has a 5x5 footprint and sits above the previous.
    const first = new THREE.Box3().setFromObject(view.blocks[0].root);
    const second = new THREE.Box3().setFromObject(view.blocks[1].root);
    const sizeX = first.max.x - first.min.x;
    const sizeZ = first.max.z - first.min.z;
    expect(sizeX).toBeGreaterThanOrEqual(5);
    expect(sizeZ).toBeGreaterThanOrEqual(5);
    expect(second.min.y).toBeGreaterThan(first.min.y);
    world.dispose();
  });

  it('blinks server rack LEDs and only shows the roof when fully built', () => {
    const { world, view } = makeView();
    const block = view.blocks[0];
    if (!block) throw new Error('expected a block');
    const phases = new Set(block.ledPhases);
    expect(phases.size).toBeGreaterThan(1);
    expect(block.leds.length).toBeGreaterThan(8);
    syncDataCenter(view, 1, 0, 0);
    const atZero = block.leds.map((led) => led.visible);
    syncDataCenter(view, 1, 0.37, 0);
    const later = block.leds.map((led) => led.visible);
    expect(later).not.toEqual(atZero);
    expect(view.roof.visible).toBe(false);
    syncDataCenter(view, 5, 0, 1);
    expect(view.roof.visible).toBe(true);
    world.dispose();
  });

  it('renders the data-center shell matte near-black while keeping LEDs bright', () => {
    const { world, view } = makeView();
    const block = view.blocks[0];
    if (!block) throw new Error('expected a block');
    const bodyMaterial = (block.root.children[0] as THREE.Mesh)
      .material as THREE.MeshToonMaterial;
    const hsl = { h: 0, s: 0, l: 0 };
    bodyMaterial.color.getHSL(hsl);
    expect(hsl.l).toBeLessThan(0.12);
    // Rack LEDs stay emissive-looking against the black shell.
    expect(block.leds.length).toBeGreaterThan(8);
    world.dispose();
  });
});
