import {
  BREAD_CAPACITY,
  DAIRY_PRODUCT_CAPACITY,
  FLOUR_CAPACITY,
  getBreadCapacity,
  getDerivedStats,
} from '../config';
import type { GameState } from '../types';
import { createInitialState } from './create-state';
import { updateKitchen } from './sim-kitchen';

function makeKitchenState(mutate: (state: GameState) => void): GameState {
  const state = createInitialState();
  state.buildings.barnBuilt = true;
  mutate(state);
  return state;
}

function withBakery(state: GameState, wheat = 0): GameState {
  state.buildings.bakery = true;
  state.buildings.silo.built = true;
  state.buildings.silo.wheat = wheat;
  return state;
}

function withDairy(state: GameState): GameState {
  state.buildings.dairy.built = true;
  return state;
}

/** Blocks the cooked-egg recipe so raw eggs are available to the bakery. */
function fillCookedCapacity(state: GameState): void {
  state.kitchen.cooked = getDerivedStats(state.upgrades).kitchenCookedCapacity;
}

describe('egg tower kitchen recipes', () => {
  it('mills one wheat into one flour at the mill duration', () => {
    const state = makeKitchenState((s) => {
      withBakery(s, 1);
    });
    updateKitchen(state, 3.999, true);
    expect(state.kitchen.flour).toBe(0);
    expect(state.buildings.silo.wheat).toBe(1);
    expect(state.kitchen.millTimer).toBeCloseTo(3.999);

    updateKitchen(state, 0.001, true);
    expect(state.kitchen.flour).toBe(1);
    expect(state.buildings.silo.wheat).toBe(0);
  });

  it('bakes one bread from one flour and one raw egg at the bake duration', () => {
    const state = makeKitchenState((s) => {
      withBakery(s);
      fillCookedCapacity(s);
      s.kitchen.flour = 1;
      s.kitchen.raw = 1;
    });
    updateKitchen(state, 5.999, true);
    expect(state.kitchen.bread).toBe(0);
    expect(state.kitchen.flour).toBe(1);
    expect(state.kitchen.raw).toBe(1);

    updateKitchen(state, 0.001, true);
    expect(state.kitchen.bread).toBe(1);
    expect(state.kitchen.flour).toBe(0);
    expect(state.kitchen.raw).toBe(0);
    expect(state.stats.breadBaked).toBe(1);
  });

  it('bakes one bread per bake without batch upgrades (base-only economy)', () => {
    const state = makeKitchenState((s) => {
      withBakery(s);
      fillCookedCapacity(s);
      s.kitchen.flour = 2;
      s.kitchen.raw = 2;
    });
    const { bakeDuration } = getDerivedStats(state.upgrades);
    updateKitchen(state, bakeDuration, true);
    expect(state.kitchen.bread).toBe(1);
    expect(state.kitchen.flour).toBe(1);
    expect(state.kitchen.raw).toBe(1);
    expect(state.stats.breadBaked).toBe(1);
  });

  it('runs mill and bake timers independently', () => {
    const state = makeKitchenState((s) => {
      withBakery(s, 2);
      fillCookedCapacity(s);
      s.kitchen.flour = 1;
      s.kitchen.raw = 1;
    });
    updateKitchen(state, 4, true);
    expect(state.kitchen.flour).toBe(2);
    expect(state.kitchen.bread).toBe(0);
    expect(state.kitchen.bakeTimer).toBeCloseTo(4);

    updateKitchen(state, 2, true);
    expect(state.kitchen.bread).toBe(1);
    expect(state.kitchen.flour).toBe(1);
    expect(state.kitchen.raw).toBe(0);
    expect(state.stats.breadBaked).toBe(1);
  });

  it('churns two milk into one cheese at the cheese duration', () => {
    const state = makeKitchenState((s) => {
      withDairy(s);
      s.kitchen.milk = 2;
    });
    updateKitchen(state, 7.999, true);
    expect(state.kitchen.cheese).toBe(0);
    expect(state.kitchen.milk).toBe(2);
    expect(state.kitchen.churnTimer).toBeCloseTo(7.999);

    updateKitchen(state, 0.001, true);
    expect(state.kitchen.cheese).toBe(1);
    expect(state.kitchen.milk).toBe(0);
    expect(state.stats.cheeseMade).toBe(1);
    expect(state.stats.milkChurned).toBe(2);
  });

  it('churns one milk into one butter at the butter duration', () => {
    const state = makeKitchenState((s) => {
      withDairy(s);
      s.kitchen.milk = 1;
    });
    updateKitchen(state, 4.999, true);
    expect(state.kitchen.butter).toBe(0);
    expect(state.kitchen.milk).toBe(1);

    updateKitchen(state, 0.001, true);
    expect(state.kitchen.butter).toBe(1);
    expect(state.kitchen.milk).toBe(0);
    expect(state.stats.butterMade).toBe(1);
    expect(state.stats.milkChurned).toBe(1);
  });

  it('prefers cheese when two milk are available and falls back to butter when cheese is full', () => {
    const preferred = makeKitchenState((s) => {
      withDairy(s);
      s.kitchen.milk = 2;
    });
    updateKitchen(preferred, 8, true);
    expect(preferred.kitchen.cheese).toBe(1);
    expect(preferred.kitchen.butter).toBe(0);

    const cheeseFull = makeKitchenState((s) => {
      withDairy(s);
      s.kitchen.cheese = DAIRY_PRODUCT_CAPACITY;
      s.kitchen.milk = 2;
    });
    updateKitchen(cheeseFull, 5, true);
    expect(cheeseFull.kitchen.cheese).toBe(DAIRY_PRODUCT_CAPACITY);
    expect(cheeseFull.kitchen.butter).toBe(1);
    expect(cheeseFull.kitchen.milk).toBe(1);
    expect(cheeseFull.stats.cheeseMade).toBe(0);
    expect(cheeseFull.stats.butterMade).toBe(1);
    expect(cheeseFull.stats.milkChurned).toBe(1);
  });

  it('does no work without a barn, bakery or dairy', () => {
    const noBarn = makeKitchenState((s) => {
      withBakery(s, 2);
      withDairy(s);
      s.buildings.barnBuilt = false;
      s.kitchen.flour = 1;
      s.kitchen.raw = 1;
      s.kitchen.milk = 2;
    });
    updateKitchen(noBarn, 20, true);
    expect(noBarn.kitchen.flour).toBe(1);
    expect(noBarn.kitchen.bread).toBe(0);
    expect(noBarn.kitchen.cheese).toBe(0);
    expect(noBarn.kitchen.churnTimer).toBe(0);
    expect(noBarn.buildings.silo.wheat).toBe(2);

    const noBakery = makeKitchenState((s) => {
      withDairy(s);
      s.buildings.silo.wheat = 2;
      s.kitchen.flour = 1;
      s.kitchen.bread = 1;
      s.kitchen.milk = 0;
      s.kitchen.cheese = 1;
      s.kitchen.butter = 1;
    });
    updateKitchen(noBakery, 20, true);
    expect(noBakery.kitchen.flour).toBe(0);
    expect(noBakery.kitchen.bread).toBe(0);
    expect(noBakery.buildings.silo.wheat).toBe(2);
    expect(noBakery.kitchen.cheese).toBe(1);
    expect(noBakery.kitchen.butter).toBe(1);

    const noDairy = makeKitchenState((s) => {
      withBakery(s);
      s.kitchen.milk = 2;
      s.kitchen.cheese = 1;
      s.kitchen.butter = 1;
    });
    updateKitchen(noDairy, 20, true);
    expect(noDairy.kitchen.milk).toBe(2);
    expect(noDairy.kitchen.cheese).toBe(1);
    expect(noDairy.kitchen.butter).toBe(1);
    expect(noDairy.stats.cheeseMade).toBe(0);
    expect(noDairy.stats.butterMade).toBe(0);
  });

  it('does not consume rotten stock or count rot as free room', () => {
    const mill = makeKitchenState((s) => {
      withBakery(s, 2);
      s.kitchen.flour = FLOUR_CAPACITY - 3;
      s.kitchen.flourRotten = 1;
    });
    updateKitchen(mill, 20, true);
    expect(mill.kitchen.flour).toBe(FLOUR_CAPACITY - 1);
    expect(mill.kitchen.flourRotten).toBe(1);
    expect(mill.buildings.silo.wheat).toBe(0);

    const bake = makeKitchenState((s) => {
      withBakery(s);
      fillCookedCapacity(s);
      s.kitchen.flour = 2;
      s.kitchen.flourRotten = 1;
      s.kitchen.raw = 2;
      s.kitchen.rawRotten = 3;
    });
    updateKitchen(bake, 6, true);
    expect(bake.kitchen.bread).toBe(1);
    expect(bake.kitchen.flour).toBe(1);
    expect(bake.kitchen.raw).toBe(1);
    expect(bake.kitchen.flourRotten).toBe(1);
    expect(bake.kitchen.rawRotten).toBe(3);
  });

  it('respects flour, bread and dairy product capacity limits', () => {
    const mill = makeKitchenState((s) => {
      withBakery(s, 20);
    });
    updateKitchen(mill, 100, true);
    expect(mill.kitchen.flour).toBe(FLOUR_CAPACITY);
    expect(mill.buildings.silo.wheat).toBe(20 - FLOUR_CAPACITY);

    const bake = makeKitchenState((s) => {
      withBakery(s);
      fillCookedCapacity(s);
      s.kitchen.bread = BREAD_CAPACITY - 1;
      s.kitchen.flour = 2;
      s.kitchen.raw = 2;
    });
    updateKitchen(bake, 6, true);
    expect(bake.kitchen.bread).toBe(BREAD_CAPACITY);
    expect(bake.kitchen.flour).toBe(1);
    expect(bake.kitchen.raw).toBe(1);
    expect(bake.stats.breadBaked).toBe(1);

    // Bread storage pads raise the bakery's bread capacity.
    const roomy = makeKitchenState((s) => {
      withBakery(s);
      fillCookedCapacity(s);
      s.buildings.breadStorage1 = true;
      s.buildings.breadStorage2 = true;
      s.kitchen.flour = 20;
      s.kitchen.raw = 20;
    });
    for (let i = 0; i < 16; i += 1) {
      updateKitchen(roomy, 6, true);
    }
    expect(roomy.kitchen.bread).toBe(getBreadCapacity(roomy.buildings));
    expect(roomy.kitchen.bread).toBeGreaterThan(BREAD_CAPACITY);

    const cheese = makeKitchenState((s) => {
      withDairy(s);
      s.kitchen.cheese = DAIRY_PRODUCT_CAPACITY - 1;
      s.kitchen.milk = 4;
    });
    updateKitchen(cheese, 8, true);
    expect(cheese.kitchen.cheese).toBe(DAIRY_PRODUCT_CAPACITY);
    expect(cheese.kitchen.milk).toBe(2);
    expect(cheese.stats.cheeseMade).toBe(1);
    expect(cheese.stats.milkChurned).toBe(2);

    const butter = makeKitchenState((s) => {
      withDairy(s);
      s.kitchen.cheese = DAIRY_PRODUCT_CAPACITY;
      s.kitchen.butter = DAIRY_PRODUCT_CAPACITY - 1;
      s.kitchen.milk = 3;
    });
    updateKitchen(butter, 5, true);
    expect(butter.kitchen.butter).toBe(DAIRY_PRODUCT_CAPACITY);
    expect(butter.kitchen.milk).toBe(2);
    expect(butter.stats.butterMade).toBe(1);
  });
});
