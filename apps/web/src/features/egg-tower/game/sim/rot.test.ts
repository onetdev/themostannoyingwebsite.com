import { EGG_ROT_SECONDS, getDerivedStats } from '../config';
import { createInitialState } from './create-state';
import { stepRot, stepStockPairRot } from './rot';
import { updateRottenEggs } from './sim-rot';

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

describe('updateRottenEggs stand specialty stock', () => {
  it('preserves existing rotten specialty stock across a tick with no new spoilage', () => {
    const state = createInitialState();
    state.market.stand.cornbreadRotten = 3;
    state.market.stand.cheeseRotten = 1;

    updateRottenEggs(state, EGG_ROT_SECONDS / 2);

    expect(state.market.stand.cornbreadRotten).toBe(3);
    expect(state.market.stand.cheeseRotten).toBe(1);
    expect(state.stats.goodsRotten).toBe(0);
  });

  it('increments goodsRotten only for newly spoiled specialty stock', () => {
    const state = createInitialState();
    const rotMultiplier = getDerivedStats(state.upgrades).rotMultiplier;
    state.market.stand.cornbread = 2;
    state.market.stand.cornbreadRotten = 3;
    state.kitchen.cornbread = 1;
    state.kitchen.cornbreadRotten = 4;

    updateRottenEggs(state, EGG_ROT_SECONDS / rotMultiplier);

    expect(state.market.stand.cornbread).toBe(1);
    expect(state.market.stand.cornbreadRotten).toBe(4);
    expect(state.kitchen.cornbread).toBe(0);
    expect(state.kitchen.cornbreadRotten).toBe(5);
    expect(state.stats.goodsRotten).toBe(2);
  });
});
