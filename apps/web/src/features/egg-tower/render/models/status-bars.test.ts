import {
  createInitialState,
  DAIRY_PRODUCT_CAPACITY,
  getBreadCapacity,
  getDerivedStats,
  getMilkStorageCapacity,
  MILK_INTERVAL_SECONDS,
} from '../../game';
import {
  getDairyMilkingStatus,
  getProcessingBarStatuses,
  getWheatHandPickStatus,
} from './status-bars';

describe('world status bar computations', () => {
  it('reports the hand-pick fill ratio and hides it with a scythe', () => {
    const base = createInitialState();
    expect(getWheatHandPickStatus(base)).toBeNull();

    const derived = getDerivedStats(base.upgrades);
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
        buildings: { ...state.buildings, scythe: true },
      }),
    ).toBeNull();
  });

  it('fills the cattle milking bar over the milk interval and flashes when full', () => {
    const base = createInitialState();
    expect(getDairyMilkingStatus(base).state).toBe('idle');

    const built = {
      ...base,
      buildings: {
        ...base.buildings,
        silo: { ...base.buildings.silo, built: true, wheat: 4 },
        dairy: {
          ...base.buildings.dairy,
          built: true,
          cows: 2,
          level: 1,
          milk: 0,
          fillTimer: MILK_INTERVAL_SECONDS / 2,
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
          milk: getMilkStorageCapacity(base.buildings),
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
      buildings: {
        ...built.buildings,
        milkStorage1: true,
        dairy: {
          ...built.buildings.dairy,
          milk: getMilkStorageCapacity(base.buildings),
          fillTimer: 0,
        },
      },
    };
    expect(getDairyMilkingStatus(tiered)).toEqual({ ratio: 0, state: 'idle' });
  });

  it('reports bakery mill and bake bars only while work is possible', () => {
    const base = createInitialState();
    expect(getProcessingBarStatuses(base).mill.state).toBe('idle');

    const derived = getDerivedStats(base.upgrades);
    const baking = {
      ...base,
      buildings: {
        ...base.buildings,
        barnBuilt: true,
        bakery: true,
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
    const breadTier = getBreadCapacity(base.buildings);
    const breadFull = {
      ...baking,
      buildings: { ...baking.buildings, breadStorage1: true },
      kitchen: { ...baking.kitchen, bread: breadTier },
    };
    expect(getProcessingBarStatuses(breadFull).bake).toEqual({
      ratio: 0.5,
      state: 'progress',
    });
  });

  it('reports the dairy churn bar for cheese and butter', () => {
    const base = createInitialState();
    const derived = getDerivedStats(base.upgrades);
    const churning = {
      ...base,
      buildings: {
        ...base.buildings,
        dairy: { ...base.buildings.dairy, built: true },
      },
      kitchen: {
        ...base.kitchen,
        milk: 2,
        churnTimer: derived.cheeseChurnDuration / 2,
      },
    };

    expect(getProcessingBarStatuses(churning).churn).toEqual({
      ratio: 0.5,
      state: 'progress',
    });

    const churnFull = {
      ...churning,
      kitchen: {
        ...churning.kitchen,
        cheese: DAIRY_PRODUCT_CAPACITY,
        butter: DAIRY_PRODUCT_CAPACITY,
      },
    };
    expect(getProcessingBarStatuses(churnFull).churn).toEqual({
      ratio: 1,
      state: 'full',
    });
  });
});
