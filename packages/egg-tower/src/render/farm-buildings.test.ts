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
  it('reveals silo wheat sheaves by stock and hides everything until built', () => {
    const world = createFarmWorld(null);
    const view = createSilo(world);
    expect(view.wheatStack).toHaveLength(10);
    syncSilo(view, false, 20);
    expect(view.root.visible).toBe(false);
    expect(view.wheatStack.every((sheaf) => !sheaf.visible)).toBe(true);

    syncSilo(view, true, 0);
    expect(view.root.visible).toBe(true);
    expect(view.wheatStack.every((sheaf) => !sheaf.visible)).toBe(true);

    syncSilo(view, true, 5);
    expect(view.wheatStack.map((sheaf) => sheaf.visible)).toEqual([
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
    expect(view.wheatStack.every((sheaf) => sheaf.visible)).toBe(true);
    world.dispose();
  });

  it('reveals milk cans by milk stock and cows by the state cow count', () => {
    const world = createFarmWorld(null);
    const view = createDairy(world);
    expect(view.milkCans).toHaveLength(3);
    expect(view.cows).toHaveLength(2);
    expect(view.extraCows.length).toBeGreaterThanOrEqual(2);

    syncDairy(view, { built: false, cows: 4, milk: 3, elapsed: 1 });
    expect(view.root.visible).toBe(false);
    expect(view.milkCans.every((can) => !can.visible)).toBe(true);
    expect(view.cows.every((cow) => !cow.visible)).toBe(true);
    expect(view.extraCows.every((cow) => !cow.visible)).toBe(true);

    syncDairy(view, { built: true, cows: 1, milk: 1, elapsed: 0.5 });
    expect(view.root.visible).toBe(true);
    expect(view.milkCans.map((can) => can.visible)).toEqual([
      true,
      false,
      false,
    ]);
    expect(view.cows.map((cow) => cow.visible)).toEqual([true, false]);
    expect(view.extraCows.every((cow) => !cow.visible)).toBe(true);

    const swayA = view.cows[0]?.rotation.y ?? 0;
    syncDairy(view, {
      built: true,
      cows: 4,
      milk: 3,
      elapsed: 2,
    });
    expect(view.milkCans.map((can) => can.visible)).toEqual([true, true, true]);
    expect(view.cows.every((cow) => cow.visible)).toBe(true);
    const visibleExtras = view.extraCows.filter((cow) => cow.visible);
    expect(visibleExtras).toHaveLength(2);
    expect(view.cows[0]?.rotation.y).not.toBe(swayA);
    world.dispose();
  });

  it('lifts the targeted cow into the UFO beam and restores it afterwards', () => {
    const world = createFarmWorld(null);
    const view = createDairy(world);
    syncDairy(view, { built: true, cows: 3, milk: 0, elapsed: 1 });
    const cow = view.extraCows[0];
    if (!cow) {
      throw new Error('missing extra cow');
    }
    const restY = cow.position.y;

    syncDairy(view, {
      built: true,
      cows: 3,
      milk: 0,
      elapsed: 1.4,
      abduction: { cowIndex: 2, lift: 0.5 },
    });
    expect(cow.position.y).toBeGreaterThan(restY);
    expect(cow.rotation.z).not.toBe(0);
    // Other cows stay grounded.
    expect(view.cows[0]?.position.y).toBe(0);

    syncDairy(view, { built: true, cows: 3, milk: 0, elapsed: 2 });
    expect(cow.position.y).toBe(restY);
    expect(cow.rotation.z).toBe(0);
    expect(cow.scale.x).toBe(1);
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
    expect(silo.root.children.map((sheaf) => sheaf.name)).toEqual(
      Array.from({ length: 10 }, (_, index) => `wheatModel-${index}`),
    );
    const dairy = createDairy(world);
    expect(dairy.milkCans.map((can) => can.name)).toEqual([
      'milkCan',
      'milkCan001',
      'milkCan002',
    ]);
    expect(dairy.cows.map((cow) => cow.name)).toEqual(['cow', 'cow001']);
    expect(dairy.extraCows.map((cow) => cow.name)).toEqual([
      'cow002',
      'cow003',
    ]);
    const bakery = createBakery(world);
    expect(bakery.ovenGlow).toBeInstanceOf(THREE.Object3D);
    expect(bakery.smoke.anchor.parent).toBe(bakery.root);
    world.dispose();
  });
});
