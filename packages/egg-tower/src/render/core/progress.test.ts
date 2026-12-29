import * as THREE from 'three';
import {
  createProgressBar,
  createWorldBar,
  getWorldBarTone,
  type ProgressBar,
  setProgressBarWidth,
  updateWorldBar,
} from './progress';
import { createFarmWorld } from './world';

function materialName(bar: ProgressBar): string | undefined {
  const material = bar.fill.material;
  return Array.isArray(material) ? undefined : material.name;
}

function makeBar(
  world: ReturnType<typeof createFarmWorld>,
  kind: 'world' | 'plain' = 'world',
): ProgressBar {
  const parent = new THREE.Group();
  world.scene.add(parent);
  const options = {
    parent,
    position: [0, 1, 0] as [number, number, number],
    width: 1,
    fillProgram: world.materials.star,
  };
  return kind === 'world'
    ? createWorldBar(world, options)
    : createProgressBar(world, options);
}

describe('world progress bar helper', () => {
  it('fills 0→1 in fill mode and drains 1→0 in drain mode', () => {
    const world = createFarmWorld(null);
    const bar = makeBar(world);

    updateWorldBar(bar, 0.5, 'fill');
    expect(bar.group.visible).toBe(true);
    expect(bar.fill.scale.x).toBeCloseTo(0.5);

    updateWorldBar(bar, 0.5, 'drain');
    expect(bar.fill.scale.x).toBeCloseTo(0.5);

    updateWorldBar(bar, 0.25, 'drain');
    expect(bar.fill.scale.x).toBeCloseTo(0.75);

    updateWorldBar(bar, 1, 'drain');
    expect(bar.group.visible).toBe(false);
    world.dispose();
  });

  it('clamps ratios and hides idle bars', () => {
    const world = createFarmWorld(null);
    const bar = makeBar(world);

    updateWorldBar(bar, 0, 'fill');
    expect(bar.group.visible).toBe(false);

    updateWorldBar(bar, -2, 'fill', { state: 'progress' });
    expect(bar.fill.scale.x).toBeCloseTo(0.02);

    updateWorldBar(bar, 5, 'drain', { state: 'progress' });
    expect(bar.fill.scale.x).toBeCloseTo(0.02);
    world.dispose();
  });

  it('maps ratios to green/amber/red and puts the final 25% in red', () => {
    expect(getWorldBarTone(1)).toBe('green');
    expect(getWorldBarTone(0.51)).toBe('green');
    expect(getWorldBarTone(0.5)).toBe('amber');
    expect(getWorldBarTone(0.26)).toBe('amber');
    expect(getWorldBarTone(0.25)).toBe('red');
    expect(getWorldBarTone(0)).toBe('red');
  });

  it('keeps the fill ratio when the bar is resized to a plot width', () => {
    const world = createFarmWorld(null);
    const bar = makeBar(world);

    updateWorldBar(bar, 0.5, 'fill');
    setProgressBarWidth(bar, 2);
    expect(bar.width).toBe(2);
    expect(bar.back.scale.x).toBeCloseTo(2.1);
    expect(bar.fill.scale.x).toBeCloseTo(1);
    expect(bar.fill.position.x).toBeCloseTo(-0.5);
    // No-op when the width is unchanged.
    const before = bar.fill.scale.x;
    setProgressBarWidth(bar, 2);
    expect(bar.fill.scale.x).toBe(before);
    world.dispose();
  });

  it('flashes full bars between the fill and full-flash programs', () => {
    const world = createFarmWorld(null);
    const bar = makeBar(world);

    updateWorldBar(bar, 1, 'fill', { elapsed: 0.3 });
    expect(bar.fill.material).toBe(bar.fullProgram);

    updateWorldBar(bar, 1, 'fill', { elapsed: 0 });
    expect(materialName(bar)).toBe('bar-green');
    world.dispose();
  });
});
