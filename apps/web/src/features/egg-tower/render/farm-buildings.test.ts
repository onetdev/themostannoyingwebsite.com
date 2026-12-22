import * as THREE from 'three';
import { createFarmWorld } from './core/world';
import {
  createBakery,
  createDairy,
  createSilo,
  syncBakery,
  syncDairy,
  syncSilo,
} from './models/buildings-farm';

describe('silo, dairy and bakery runtime views', () => {
  it('reveals silo corn cobs by stock and hides everything until built', () => {
    const world = createFarmWorld(null);
    const view = createSilo(world);
    expect(view.cornStack).toHaveLength(10);
    syncSilo(view, false, 20);
    expect(view.root.visible).toBe(false);
    expect(view.cornStack.every((cob) => !cob.visible)).toBe(true);

    syncSilo(view, true, 0);
    expect(view.root.visible).toBe(true);
    expect(view.cornStack.every((cob) => !cob.visible)).toBe(true);

    syncSilo(view, true, 5);
    expect(view.cornStack.map((cob) => cob.visible)).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);

    syncSilo(view, true, 100);
    expect(view.cornStack.every((cob) => cob.visible)).toBe(true);
    world.dispose();
  });

  it('reveals milk cans by milk stock and sways cows', () => {
    const world = createFarmWorld(null);
    const view = createDairy(world);
    expect(view.milkCans).toHaveLength(3);
    expect(view.cows).toHaveLength(2);

    syncDairy(view, false, 3, 1);
    expect(view.root.visible).toBe(false);
    expect(view.milkCans.every((can) => !can.visible)).toBe(true);

    syncDairy(view, true, 1, 0.5);
    expect(view.root.visible).toBe(true);
    expect(view.milkCans.map((can) => can.visible)).toEqual([
      true,
      false,
      false,
    ]);
    const swayA = view.cows[0]?.rotation.y ?? 0;
    syncDairy(view, true, 3, 2);
    expect(view.milkCans.map((can) => can.visible)).toEqual([true, true, true]);
    expect(view.cows[0]?.rotation.y).not.toBe(swayA);
    world.dispose();
  });

  it('toggles bakery oven glow and chimney smoke while active', () => {
    const world = createFarmWorld(null);
    const view = createBakery(world);
    expect(view.smoke.puffs).toHaveLength(4);

    syncBakery(view, true, false, 0);
    expect(view.ovenGlow.visible).toBe(false);
    expect(view.smoke.puffs.every((puff) => !puff.visible)).toBe(true);

    syncBakery(view, true, true, 0.4);
    expect(view.ovenGlow.visible).toBe(true);
    expect(view.smoke.puffs.every((puff) => puff.visible)).toBe(true);

    syncBakery(view, false, true, 0.4);
    expect(view.root.visible).toBe(false);
    world.dispose();
  });

  it('keeps the runtime placeholders ready for GLB node rebinding', () => {
    const world = createFarmWorld(null);
    const silo = createSilo(world);
    expect(silo.root.children.map((cob) => cob.name)).toEqual(
      Array.from({ length: 10 }, (_, index) => `wheatModel-${index}`),
    );
    const dairy = createDairy(world);
    expect(dairy.milkCans.map((can) => can.name)).toEqual([
      'milkCan',
      'milkCan001',
      'milkCan002',
    ]);
    expect(dairy.cows.map((cow) => cow.name)).toEqual(['cow', 'cow001']);
    const bakery = createBakery(world);
    expect(bakery.ovenGlow).toBeInstanceOf(THREE.Object3D);
    expect(bakery.smoke.anchor.parent).toBe(bakery.root);
    world.dispose();
  });
});
