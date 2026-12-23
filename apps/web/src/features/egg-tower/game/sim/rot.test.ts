import { EGG_ROT_SECONDS, getDerivedStats, getTrashCapacity } from '../config';
import { createInitialState } from './create-state';
import { stepRot, stepStockPairRot } from './rot';
import { discardStockRotten, updateRottenEggs } from './sim-rot';

describe('egg rot', () => {
  it('turns one egg rotten per rot interval', () => {
    const half = stepRot(3, 0, 0, EGG_ROT_SECONDS / 2);
    expect(half.rotted).toBe(0);
    expect(half.fresh).toBe(3);
    expect(half.timer).toBeCloseTo(EGG_ROT_SECONDS / 2, 5);

    const full = stepRot(3, 0, 0, EGG_ROT_SECONDS + 0.1);
    expect(full.rotted).toBe(1);
    expect(full.fresh).toBe(2);
    expect(full.rotten).toBe(1);
    expect(full.timer).toBeCloseTo(0.1, 5);
  });

  it('resets the timer when a stock is empty', () => {
    const result = stepRot(0, 2, 50, 10);
    expect(result.timer).toBe(0);
    expect(result.rotten).toBe(2);
  });

  it('ages raw and cooked stock separately', () => {
    const result = stepStockPairRot(
      {
        raw: 1,
        cooked: 1,
        rawRotten: 0,
        cookedRotten: 0,
        rawRotTimer: 0,
        cookedRotTimer: 0,
      },
      EGG_ROT_SECONDS,
    );
    expect(result.raw).toBe(0);
    expect(result.cooked).toBe(0);
    expect(result.rawRotten).toBe(1);
    expect(result.cookedRotten).toBe(1);
    expect(result.rotted).toBe(2);
  });
});

describe('updateRottenEggs specialty stock', () => {
  function quietEggStocks(state: ReturnType<typeof createInitialState>) {
    state.coops = state.coops.map((coop) => ({ ...coop, eggs: 0, rotten: 0 }));
    state.kitchen = {
      ...state.kitchen,
      raw: 0,
      cooked: 0,
      rawRotten: 0,
      cookedRotten: 0,
      rawRotTimer: 0,
      cookedRotTimer: 0,
    };
    state.market = {
      ...state.market,
      stand: {
        ...state.market.stand,
        raw: 0,
        cooked: 0,
        rawRotten: 0,
        cookedRotten: 0,
        rawRotTimer: 0,
        cookedRotTimer: 0,
      },
    };
    state.worker = {
      ...state.worker,
      carriedRaw: 0,
      carriedCooked: 0,
      carriedRotten: 0,
      carriedRotTimer: 0,
    };
    return state;
  }

  it('rots every kitchen specialty good and preserves existing rotten stock', () => {
    const state = quietEggStocks(createInitialState());
    const rotMultiplier = getDerivedStats(state.upgrades).rotMultiplier;
    state.kitchen = {
      ...state.kitchen,
      flour: 1,
      flourRotten: 2,
      flourRotTimer: 0,
      bread: 1,
      breadRotten: 1,
      breadRotTimer: 0,
      milk: 1,
      milkRotten: 0,
      milkRotTimer: 0,
      cheese: 1,
      cheeseRotten: 3,
      cheeseRotTimer: 0,
      butter: 1,
      butterRotten: 0,
      butterRotTimer: 0,
    };

    updateRottenEggs(state, EGG_ROT_SECONDS / rotMultiplier + 0.01);

    expect(state.kitchen.flour).toBe(0);
    expect(state.kitchen.flourRotten).toBe(3);
    expect(state.kitchen.flourRotTimer).toBe(0);
    expect(state.kitchen.bread).toBe(0);
    expect(state.kitchen.breadRotten).toBe(2);
    expect(state.kitchen.breadRotTimer).toBe(0);
    expect(state.kitchen.milk).toBe(0);
    expect(state.kitchen.milkRotten).toBe(1);
    expect(state.kitchen.milkRotTimer).toBe(0);
    expect(state.kitchen.cheese).toBe(0);
    expect(state.kitchen.cheeseRotten).toBe(4);
    expect(state.kitchen.cheeseRotTimer).toBe(0);
    expect(state.kitchen.butter).toBe(0);
    expect(state.kitchen.butterRotten).toBe(1);
    expect(state.kitchen.butterRotTimer).toBe(0);
    expect(state.stats.goodsRotten).toBe(5);
    expect(state.stats.eggsRotten).toBe(0);
  });

  it('ages kitchen specialty goods with independent timers', () => {
    const state = quietEggStocks(createInitialState());
    state.kitchen = {
      ...state.kitchen,
      flour: 2,
      flourRotten: 0,
      flourRotTimer: 0,
      bread: 2,
      breadRotten: 1,
      breadRotTimer: EGG_ROT_SECONDS / 2,
    };

    updateRottenEggs(state, EGG_ROT_SECONDS / 2);

    expect(state.kitchen.bread).toBe(1);
    expect(state.kitchen.breadRotten).toBe(2);
    expect(state.kitchen.breadRotTimer).toBe(0);
    expect(state.kitchen.flour).toBe(2);
    expect(state.kitchen.flourRotten).toBe(0);
    expect(state.kitchen.flourRotTimer).toBeCloseTo(EGG_ROT_SECONDS / 2, 5);
    expect(state.stats.goodsRotten).toBe(1);
  });

  it('rots every stand specialty good and preserves existing rotten stock', () => {
    const state = quietEggStocks(createInitialState());
    const rotMultiplier = getDerivedStats(state.upgrades).rotMultiplier;
    state.market = {
      ...state.market,
      stand: {
        ...state.market.stand,
        bread: 1,
        breadRotten: 2,
        breadRotTimer: 0,
        milk: 1,
        milkRotten: 0,
        milkRotTimer: 0,
        cheese: 1,
        cheeseRotten: 1,
        cheeseRotTimer: 0,
        butter: 1,
        butterRotten: 0,
        butterRotTimer: 0,
      },
    };

    updateRottenEggs(state, EGG_ROT_SECONDS / rotMultiplier + 0.01);

    expect(state.market.stand.bread).toBe(0);
    expect(state.market.stand.breadRotten).toBe(3);
    expect(state.market.stand.breadRotTimer).toBe(0);
    expect(state.market.stand.milk).toBe(0);
    expect(state.market.stand.milkRotten).toBe(1);
    expect(state.market.stand.milkRotTimer).toBe(0);
    expect(state.market.stand.cheese).toBe(0);
    expect(state.market.stand.cheeseRotten).toBe(2);
    expect(state.market.stand.cheeseRotTimer).toBe(0);
    expect(state.market.stand.butter).toBe(0);
    expect(state.market.stand.butterRotten).toBe(1);
    expect(state.market.stand.butterRotTimer).toBe(0);
    expect(state.stats.goodsRotten).toBe(4);
    expect(state.stats.eggsRotten).toBe(0);
  });

  it('ages stand specialty goods with independent timers', () => {
    const state = quietEggStocks(createInitialState());
    state.market = {
      ...state.market,
      stand: {
        ...state.market.stand,
        bread: 2,
        breadRotten: 3,
        breadRotTimer: EGG_ROT_SECONDS / 2,
        milk: 2,
        milkRotten: 0,
        milkRotTimer: 0,
        cheese: 2,
        cheeseRotten: 0,
        cheeseRotTimer: 0,
        butter: 2,
        butterRotten: 0,
        butterRotTimer: 0,
      },
    };

    updateRottenEggs(state, EGG_ROT_SECONDS / 2);

    expect(state.market.stand.bread).toBe(1);
    expect(state.market.stand.breadRotten).toBe(4);
    expect(state.market.stand.breadRotTimer).toBe(0);
    expect(state.market.stand.milk).toBe(2);
    expect(state.market.stand.milkRotten).toBe(0);
    expect(state.market.stand.milkRotTimer).toBeCloseTo(EGG_ROT_SECONDS / 2, 5);
    expect(state.market.stand.cheese).toBe(2);
    expect(state.market.stand.cheeseRotten).toBe(0);
    expect(state.market.stand.cheeseRotTimer).toBeCloseTo(
      EGG_ROT_SECONDS / 2,
      5,
    );
    expect(state.market.stand.butter).toBe(2);
    expect(state.market.stand.butterRotten).toBe(0);
    expect(state.market.stand.butterRotTimer).toBeCloseTo(
      EGG_ROT_SECONDS / 2,
      5,
    );
    expect(state.stats.goodsRotten).toBe(1);
  });

  it('preserves existing stand specialty stock across a tick with no new spoilage', () => {
    const state = createInitialState();
    state.market.stand.breadRotten = 3;
    state.market.stand.cheeseRotten = 1;

    updateRottenEggs(state, EGG_ROT_SECONDS / 2);

    expect(state.market.stand.breadRotten).toBe(3);
    expect(state.market.stand.cheeseRotten).toBe(1);
    expect(state.stats.goodsRotten).toBe(0);
  });

  it('increments goodsRotten only for newly spoiled specialty stock', () => {
    const state = createInitialState();
    const rotMultiplier = getDerivedStats(state.upgrades).rotMultiplier;
    state.market.stand.bread = 2;
    state.market.stand.breadRotten = 3;
    state.kitchen.bread = 1;
    state.kitchen.breadRotten = 4;

    updateRottenEggs(state, EGG_ROT_SECONDS / rotMultiplier);

    expect(state.market.stand.bread).toBe(1);
    expect(state.market.stand.breadRotten).toBe(4);
    expect(state.kitchen.bread).toBe(0);
    expect(state.kitchen.breadRotten).toBe(5);
    expect(state.stats.goodsRotten).toBe(2);
  });
});

describe('updateRottenEggs carried stock', () => {
  it('rots carried eggs while leaving carried milk and wheat fresh', () => {
    const state = createInitialState();
    const rotMultiplier = getDerivedStats(state.upgrades).rotMultiplier;
    state.coops = state.coops.map((coop) => ({ ...coop, eggs: 0 }));
    state.worker = {
      ...state.worker,
      carriedRaw: 1,
      carriedCooked: 1,
      carriedMilk: 2,
      carriedWheat: 3,
    };

    updateRottenEggs(state, (EGG_ROT_SECONDS * 2) / rotMultiplier + 0.01);

    expect(state.worker.carriedRaw).toBe(0);
    expect(state.worker.carriedCooked).toBe(0);
    expect(state.worker.carriedRotten).toBe(2);
    expect(state.worker.carriedMilk).toBe(2);
    expect(state.worker.carriedWheat).toBe(3);
    expect(state.stats.eggsRotten).toBe(2);
    expect(state.stats.goodsRotten).toBe(0);
  });
});

describe('discardStockRotten', () => {
  it('clears every kitchen rotten field the bin has room for, with split trash accounting', () => {
    const state = createInitialState();
    // A maxed bin (15) swallows this whole pile at once.
    state.upgrades = { ...state.upgrades, trash: 3 };
    state.buildings.trash.level = 3;
    state.kitchen = {
      ...state.kitchen,
      raw: 7,
      cooked: 8,
      rawRotten: 2,
      cookedRotten: 1,
      rawRotTimer: 16,
      cookedRotTimer: 17,
      flour: 2,
      flourRotten: 1,
      flourRotTimer: 11,
      bread: 3,
      breadRotten: 2,
      breadRotTimer: 12,
      milk: 4,
      milkRotten: 3,
      milkRotTimer: 13,
      cheese: 5,
      cheeseRotten: 4,
      cheeseRotTimer: 14,
      butter: 6,
      butterRotten: 5,
      butterRotTimer: 15,
    };

    const trashed = discardStockRotten(state, state.kitchen);

    // The maxed bin holds 15 of the 18 units: eggs first, then goods.
    expect(trashed).toBe(15);
    expect(state.buildings.trash.units).toBe(15);
    expect(state.kitchen.raw).toBe(7);
    expect(state.kitchen.cooked).toBe(8);
    expect(state.kitchen.flour).toBe(2);
    expect(state.kitchen.bread).toBe(3);
    expect(state.kitchen.milk).toBe(4);
    expect(state.kitchen.cheese).toBe(5);
    expect(state.kitchen.butter).toBe(6);
    expect(state.kitchen.rawRotten).toBe(0);
    expect(state.kitchen.cookedRotten).toBe(0);
    expect(state.kitchen.flourRotten).toBe(0);
    expect(state.kitchen.breadRotten).toBe(0);
    // The last three spoiled milk units wait for the next empty bin.
    expect(state.kitchen.milkRotten).toBe(3);
    expect(state.kitchen.cheeseRotten).toBe(0);
    expect(state.kitchen.butterRotten).toBe(0);
    expect(state.kitchen.rawRotTimer).toBe(0);
    expect(state.kitchen.cookedRotTimer).toBe(0);
    expect(state.kitchen.flourRotTimer).toBe(0);
    expect(state.kitchen.breadRotTimer).toBe(0);
    expect(state.kitchen.milkRotTimer).toBe(13);
    expect(state.kitchen.cheeseRotTimer).toBe(0);
    expect(state.kitchen.butterRotTimer).toBe(0);
    expect(state.stats.eggsTrashed).toBe(3);
    expect(state.stats.goodsTrashed).toBe(12);
    expect(state.stats.eggsRotten).toBe(0);
    expect(state.stats.goodsRotten).toBe(0);
  });

  it('clears every stand rotten field the bin has room for, with split trash accounting', () => {
    const state = createInitialState();
    state.upgrades = { ...state.upgrades, trash: 3 };
    state.buildings.trash.level = 3;
    state.market = {
      ...state.market,
      stand: {
        ...state.market.stand,
        raw: 4,
        cooked: 5,
        rawRotten: 1,
        cookedRotten: 2,
        rawRotTimer: 21,
        cookedRotTimer: 22,
        bread: 2,
        breadRotten: 1,
        breadRotTimer: 23,
        milk: 3,
        milkRotten: 2,
        milkRotTimer: 24,
        cheese: 4,
        cheeseRotten: 3,
        cheeseRotTimer: 25,
        butter: 5,
        butterRotten: 4,
        butterRotTimer: 26,
      },
    };

    const trashed = discardStockRotten(state, state.market.stand);

    expect(trashed).toBe(13);
    expect(state.market.stand.raw).toBe(4);
    expect(state.market.stand.cooked).toBe(5);
    expect(state.market.stand.bread).toBe(2);
    expect(state.market.stand.milk).toBe(3);
    expect(state.market.stand.cheese).toBe(4);
    expect(state.market.stand.butter).toBe(5);
    expect(state.market.stand.rawRotten).toBe(0);
    expect(state.market.stand.cookedRotten).toBe(0);
    expect(state.market.stand.breadRotten).toBe(0);
    expect(state.market.stand.milkRotten).toBe(0);
    expect(state.market.stand.cheeseRotten).toBe(0);
    expect(state.market.stand.butterRotten).toBe(0);
    expect(state.market.stand.rawRotTimer).toBe(0);
    expect(state.market.stand.cookedRotTimer).toBe(0);
    expect(state.market.stand.breadRotTimer).toBe(0);
    expect(state.market.stand.milkRotTimer).toBe(0);
    expect(state.market.stand.cheeseRotTimer).toBe(0);
    expect(state.market.stand.butterRotTimer).toBe(0);
    expect(state.stats.eggsTrashed).toBe(3);
    expect(state.stats.goodsTrashed).toBe(10);
  });

  it('is a no-op when nothing is rotten so fresh rot timers survive', () => {
    const state = createInitialState();
    state.kitchen = {
      ...state.kitchen,
      bread: 2,
      breadRotTimer: 30,
    };

    const trashed = discardStockRotten(state, state.kitchen);

    expect(trashed).toBe(0);
    expect(state.kitchen.bread).toBe(2);
    expect(state.kitchen.breadRotTimer).toBe(30);
    expect(state.stats.eggsTrashed).toBe(0);
    expect(state.stats.goodsTrashed).toBe(0);
  });

  it('fills the trash bin and leaves the overflow for a later trip', () => {
    const state = createInitialState();
    // Base bin capacity is 5 units.
    const capacity = getTrashCapacity(state.buildings.trash.level);
    expect(capacity).toBe(5);
    state.kitchen = {
      ...state.kitchen,
      rawRotten: capacity + 2,
      rawRotTimer: 5,
    };

    const trashed = discardStockRotten(state, state.kitchen);
    expect(trashed).toBe(capacity);
    expect(state.buildings.trash.units).toBe(capacity);
    expect(state.stats.eggsTrashed).toBe(capacity);
    expect(state.kitchen.rawRotten).toBe(2);

    // A full bin accepts nothing further until a truck visit empties it.
    const rejected = discardStockRotten(state, state.kitchen);
    expect(rejected).toBe(0);
    expect(state.kitchen.rawRotten).toBe(2);
    expect(state.buildings.trash.units).toBe(capacity);
  });

  it('accepts more units after a trash upgrade raises the bin capacity', () => {
    const state = createInitialState();
    // The trash pad bumps the upgrade track; capacity follows it.
    state.upgrades = { ...state.upgrades, trash: 2 };
    const capacity = getTrashCapacity(2);
    expect(capacity).toBe(10);
    state.market.stand.cookedRotten = capacity;

    const trashed = discardStockRotten(state, state.market.stand);
    expect(trashed).toBe(capacity);
    expect(state.buildings.trash.units).toBe(capacity);
  });
});
