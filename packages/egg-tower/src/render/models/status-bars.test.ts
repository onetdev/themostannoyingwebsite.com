import { buildingsConfig } from '#/config';
import { createInitialState } from '#/game';
import {
  getBreadCapacity,
  getDerivedStats,
  getMilkStorageCapacity,
} from '#/game/derived-stats';
import {
  getDairyMilkingStatus,
  getProcessingBarStatuses,
  getWheatHandPickStatus,
} from './status-bars';

describe('world status bar computations', () => {
  it('reports the hand-pick fill ratio and hides it with a scythe', () => {
    const base = createInitialState();
    expect(getWheatHandPickStatus(base)).toBeNull();

    const derived = getDerivedStats(base.purchases);
    const state = {
      ...base,
      worker: {
        ...base.worker,
        handPickTarget: 3,
        handPickTimer: derived.handPickSeconds / 2,
      },
    };
    expect(getWheatHandPickStatus(state)).toEqual({
      ratio: 0.5,
      target: 3,
    });

    expect(
      getWheatHandPickStatus({
        ...state,
        purchases: { ...state.purchases, scythe: 1 },
      }),
    ).toBeNull();
  });

  it('fills the cattle milking bar over the milk interval and flashes when full', () => {
    const base = createInitialState();
    expect(getDairyMilkingStatus(base).state).toBe('idle');

    const built = {
      ...base,
      purchases: { ...base.purchases, 'cattle-area': 1 },
      buildings: {
        ...base.buildings,
        silo: { ...base.buildings.silo, wheat: 4 },
        dairy: {
          ...base.buildings.dairy,
          cows: 2,
          milk: 0,
          fillTimer: buildingsConfig.dairy.milkIntervalSeconds / 2,
        },
      },
    };
    expect(getDairyMilkingStatus(built)).toEqual({
      ratio: 0.5,
      state: 'progress',
    });

    const full = {
      ...built,
      buildings: {
        ...built.buildings,
        dairy: {
          ...built.buildings.dairy,
          milk: getMilkStorageCapacity(base.purchases),
          fillTimer: 0,
        },
      },
    };
    expect(getDairyMilkingStatus(full)).toEqual({
      ratio: 1,
      state: 'full',
    });

    // An empty silo pauses production without resetting fill progress.
    const unfed = {
      ...built,
      buildings: {
        ...built.buildings,
        silo: { ...built.buildings.silo, wheat: 0 },
      },
    };
    expect(getDairyMilkingStatus(unfed)).toEqual({ ratio: 0, state: 'idle' });

    // Milk storage tiers raise the full threshold.
    const tiered = {
      ...built,
      purchases: { ...built.purchases, 'milk-storage': 1 },
      buildings: {
        ...built.buildings,
        dairy: {
          ...built.buildings.dairy,
          milk: getMilkStorageCapacity(base.purchases),
          fillTimer: 0,
        },
      },
    };
    expect(getDairyMilkingStatus(tiered)).toEqual({ ratio: 0, state: 'idle' });
  });

  it('reports bakery mill and bake bars only while work is possible', () => {
    const base = createInitialState();
    expect(getProcessingBarStatuses(base).mill.state).toBe('idle');

    const derived = getDerivedStats(base.purchases);
    const baking = {
      ...base,
      purchases: { ...base.purchases, barn: 1, bakery: 1 },
      buildings: {
        ...base.buildings,
        silo: { ...base.buildings.silo, wheat: 2 },
      },
      kitchen: {
        ...base.kitchen,
        millTimer: derived.millDuration / 4,
        bakeTimer: derived.bakeDuration / 2,
        flour: 1,
        raw: 1,
      },
    };
    const statuses = getProcessingBarStatuses(baking);
    expect(statuses.mill).toEqual({ ratio: 0.25, state: 'progress' });
    expect(statuses.bake).toEqual({ ratio: 0.5, state: 'progress' });

    const millFull = {
      ...baking,
      kitchen: { ...baking.kitchen, flour: 8 },
    };
    expect(getProcessingBarStatuses(millFull).mill).toEqual({
      ratio: 1,
      state: 'full',
    });

    // Bread storage tiers raise the full threshold for the bake bar.
    const breadTier = getBreadCapacity(base.purchases);
    const breadFull = {
      ...baking,
      purchases: { ...baking.purchases, 'bread-storage': 1 },
      kitchen: { ...baking.kitchen, bread: breadTier },
    };
    expect(getProcessingBarStatuses(breadFull).bake).toEqual({
      ratio: 0.5,
      state: 'progress',
    });
  });
});
