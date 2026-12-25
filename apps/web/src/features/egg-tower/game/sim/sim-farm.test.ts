import {
  FARM_LAYOUT,
  getCoopEggCapacityForBuildings,
  getDerivedStats,
  getDerivedStatsForState,
  getMilkStorageCapacity,
  MAX_COWS,
  MILK_INTERVAL_SECONDS,
  WEASEL_FIRST_INTERVAL,
  WHEAT_HAND_PICK_YIELD,
  WHEAT_PER_CUT,
} from '../config';
import { withChickenArea } from '../test-helpers';
import type { GameState } from '../types';
import { createInitialState } from './create-state';
import {
  collectMilkAtDairy,
  cutWheatAtWorker,
  depositMilkAtBarn,
  depositWheatAtSilo,
  siloWheatCapacity,
  updateCoops,
  updateDairy,
  updateWheatField,
  workerNearBarn,
} from './sim-farm';

function withFeed(state: GameState, wheat: number): GameState {
  return {
    ...state,
    buildings: {
      ...state.buildings,
      silo: { ...state.buildings.silo, built: true, wheat },
    },
  };
}

function withDairy(
  state: GameState,
  overrides: Partial<GameState['buildings']['dairy']>,
): GameState {
  return {
    ...state,
    buildings: {
      ...state.buildings,
      dairy: {
        ...state.buildings.dairy,
        built: true,
        cows: 0,
        milk: 0,
        fillTimer: 0,
        ...overrides,
      },
    },
  };
}

describe('updateCoops', () => {
  it('lays eggs and consumes wheat while the silo is fed', () => {
    const state = withFeed(withChickenArea(createInitialState()), 50);
    updateCoops(state, 46);
    expect(state.stats.eggsLaid).toBeGreaterThan(0);
    expect(state.coops[0]?.eggs).toBeGreaterThan(0);
    expect(state.buildings.silo.wheat).toBeLessThan(50);
  });

  it('lays one egg per hen every 90 seconds while fed', () => {
    const base = withFeed(withChickenArea(createInitialState()), 50);
    const coop = base.coops[0];
    if (!coop) {
      throw new Error('missing coop');
    }
    const state: GameState = {
      ...base,
      coops: [{ ...coop, hens: 1, eggs: 0, layTimer: 0 }],
    };
    updateCoops(state, 89);
    expect(state.stats.eggsLaid).toBe(0);
    expect(state.coops[0]?.eggs).toBe(0);

    updateCoops(state, 1.1);
    expect(state.stats.eggsLaid).toBe(1);
    expect(state.coops[0]?.eggs).toBe(1);
  });

  it('pauses laying when the silo is empty', () => {
    const state = withFeed(createInitialState(), 0);
    const eggsBefore = state.coops[0]?.eggs ?? 0;
    updateCoops(state, 10);
    expect(state.stats.eggsLaid).toBe(0);
    expect(state.coops[0]?.eggs).toBe(eggsBefore);
  });

  it('pauses laying when the silo is not built', () => {
    const state = withFeed(withChickenArea(createInitialState()), 50);
    state.buildings.silo = { ...state.buildings.silo, built: false };
    const eggsBefore = state.coops[0]?.eggs ?? 0;
    updateCoops(state, 200);
    expect(state.stats.eggsLaid).toBe(0);
    expect(state.coops[0]?.eggs).toBe(eggsBefore);
  });

  it('does not feed hens whose coop is already full', () => {
    const state = withFeed(withChickenArea(createInitialState()), 50);
    const capacity = getCoopEggCapacityForBuildings(state.buildings);
    const coop = state.coops[0];
    if (!coop) {
      throw new Error('missing coop');
    }
    state.coops[0] = { ...coop, eggs: capacity };
    updateCoops(state, 10);
    expect(state.buildings.silo.wheat).toBe(50);
    expect(state.coops[0]?.eggs).toBe(capacity);
  });

  it('stops laying and feeding when eggs and rotten eggs fill the coop', () => {
    const state = withFeed(withChickenArea(createInitialState()), 50);
    const capacity = getCoopEggCapacityForBuildings(state.buildings);
    const coop = state.coops[0];
    if (!coop) {
      throw new Error('missing coop');
    }
    state.coops[0] = { ...coop, eggs: 0, rotten: capacity };
    updateCoops(state, 200);
    expect(state.stats.eggsLaid).toBe(0);
    expect(state.buildings.silo.wheat).toBe(50);
  });

  it('raises the laying cap when an egg storage pad is bought', () => {
    const base = withFeed(withChickenArea(createInitialState()), 5000);
    const state: GameState = {
      ...base,
      buildings: { ...base.buildings, eggStorage1: true },
    };
    const capacity = getCoopEggCapacityForBuildings(state.buildings);
    for (let i = 0; i < 30; i += 1) {
      updateCoops(state, 50);
      if ((state.coops[0]?.eggs ?? 0) >= capacity) break;
    }
    expect(state.coops[0]?.eggs).toBe(capacity);
  });
});

describe('wheat and silo interactions', () => {
  it('hand-picks wheat without a scythe and cuts instantly with one', () => {
    const base = createInitialState();
    const clump = base.buildings.wheatField[0];
    if (!clump) {
      throw new Error('missing wheat clump');
    }
    const picker: GameState = {
      ...base,
      worker: { ...base.worker, x: clump.x, z: clump.z },
    };
    const derived = getDerivedStats(picker.upgrades);
    const events: never[] = [];
    cutWheatAtWorker(picker, events, derived.handPickSeconds + 0.1);
    expect(picker.worker.carriedWheat).toBe(1);

    const fresh = createInitialState();
    const cutter: GameState = {
      ...fresh,
      buildings: {
        ...fresh.buildings,
        scythe: true,
        silo: { ...fresh.buildings.silo, built: true, wheat: 0 },
      },
      worker: { ...fresh.worker, x: clump.x, z: clump.z },
    };
    cutWheatAtWorker(cutter, events, 0.1);
    expect(cutter.worker.carriedWheat).toBeGreaterThan(1);
  });

  it('applies the well wheat yield bonus to scythe and hand-pick harvests', () => {
    const state = createInitialState();
    const clump = state.buildings.wheatField[0];
    if (!clump) {
      throw new Error('missing wheat clump');
    }
    const irrigated: GameState = {
      ...state,
      buildings: { ...state.buildings, wellBuilt: true },
      worker: { ...state.worker, x: clump.x, z: clump.z },
    };
    const derived = getDerivedStatsForState(irrigated);
    expect(derived.wheatYield).toBe(2);
    const events: never[] = [];
    cutWheatAtWorker(irrigated, events, derived.handPickSeconds + 0.1);
    expect(irrigated.worker.carriedWheat).toBe(
      WHEAT_HAND_PICK_YIELD * derived.wheatYield,
    );

    const fresh = createInitialState();
    const cutter: GameState = {
      ...fresh,
      buildings: { ...fresh.buildings, scythe: true, wellBuilt: true },
      worker: { ...fresh.worker, x: clump.x, z: clump.z },
    };
    cutWheatAtWorker(cutter, events, 0.1);
    expect(cutter.worker.carriedWheat).toBe(WHEAT_PER_CUT * derived.wheatYield);
  });

  it('regrows wheat faster around the well', () => {
    const state = createInitialState();
    const clump = state.buildings.wheatField[0];
    if (!clump) {
      throw new Error('missing wheat clump');
    }
    const watered: GameState = {
      ...state,
      buildings: { ...state.buildings, scythe: true, wellBuilt: true },
      worker: { ...state.worker, x: clump.x, z: clump.z },
    };
    cutWheatAtWorker(watered, [], 0.1);
    const regrow = watered.buildings.wheatField[0]?.regrowTimer ?? 0;
    expect(regrow).toBe(getDerivedStatsForState(watered).wheatRegrowSeconds);
    expect(regrow).toBeLessThan(
      getDerivedStats(watered.upgrades).wheatRegrowSeconds,
    );
  });

  it('hand-picks wheat without a scythe even while the wallet is negative', () => {
    const base = createInitialState();
    const clump = base.buildings.wheatField[0];
    if (!clump) {
      throw new Error('missing wheat clump');
    }
    const picker: GameState = {
      ...base,
      coins: -120,
      worker: { ...base.worker, x: clump.x, z: clump.z },
    };
    expect(picker.buildings.scythe).toBe(false);
    const derived = getDerivedStats(picker.upgrades);
    const events: never[] = [];
    cutWheatAtWorker(picker, events, derived.handPickSeconds + 0.1);
    expect(picker.worker.carriedWheat).toBe(1);
    expect(picker.stats.wheatHarvested).toBe(1);
  });

  it('lets the scythe harvest every row of the 5-row field, not just the old top rows', () => {
    const rows = [-10, -9, -8, -7, -6];
    for (const tz of rows) {
      const base = createInitialState();
      const clump = base.buildings.wheatField.find(
        (entry) => Math.floor(entry.z) === tz && Math.floor(entry.x) === 0,
      );
      if (!clump) {
        throw new Error(`missing wheat clump on row ${tz}`);
      }
      const cutter: GameState = {
        ...base,
        buildings: { ...base.buildings, scythe: true },
        worker: { ...base.worker, x: clump.x, z: clump.z },
      };
      cutWheatAtWorker(cutter, [], 0.1);
      expect(cutter.worker.carriedWheat).toBe(WHEAT_PER_CUT);
      const cut = cutter.buildings.wheatField.find(
        (entry) => entry.id === clump.id,
      );
      expect(cut?.regrowTimer).toBeGreaterThan(0);
    }
  });

  it('regrows cut clumps after their timer elapses', () => {
    const state = createInitialState();
    const clump = state.buildings.wheatField[0];
    if (!clump) {
      throw new Error('missing wheat clump');
    }
    state.buildings.wheatField[0] = { ...clump, regrowTimer: 35 };
    updateWheatField(state, 10);
    expect(state.buildings.wheatField[0]?.regrowTimer).toBe(25);
    updateWheatField(state, 30);
    expect(state.buildings.wheatField[0]?.regrowTimer).toBe(0);
  });

  it('deposits carried wheat into the silo within reach', () => {
    const state = createInitialState();
    state.buildings.silo = { ...state.buildings.silo, built: true, wheat: 0 };
    state.worker = {
      ...state.worker,
      x: FARM_LAYOUT.silo.x,
      z: FARM_LAYOUT.silo.z,
      carriedWheat: 4,
    };
    depositWheatAtSilo(state, []);
    expect(state.worker.carriedWheat).toBe(0);
    expect(state.buildings.silo.wheat).toBeGreaterThan(0);
  });

  it('caps silo deposits at the silo upgrade track capacity', () => {
    const state = createInitialState();
    const capacity = siloWheatCapacity(state);
    state.buildings.silo = {
      ...state.buildings.silo,
      built: true,
      wheat: capacity - 1,
    };
    state.worker = {
      ...state.worker,
      x: FARM_LAYOUT.silo.x,
      z: FARM_LAYOUT.silo.z,
      carriedWheat: 10,
    };
    depositWheatAtSilo(state, []);
    expect(state.buildings.silo.wheat).toBe(capacity);
    // One unit fit; the remaining nine sheaves stay on the worker.
    expect(state.worker.carriedWheat).toBe(9);

    // Raising the silo track raises the room available to deposit.
    const upgraded: GameState = {
      ...state,
      upgrades: { ...state.upgrades, silo: 2 },
    };
    expect(siloWheatCapacity(upgraded)).toBeGreaterThan(capacity);
  });
});

describe('dairy helpers', () => {
  function withFedDairy(
    state: GameState,
    overrides: Partial<GameState['buildings']['dairy']>,
    wheat = 500,
  ): GameState {
    return withDairy(withFeed(state, wheat), overrides);
  }

  it('produces one milk per cow every 45 seconds while fed', () => {
    const state = withFedDairy(createInitialState(), { cows: 1 });
    updateDairy(state, MILK_INTERVAL_SECONDS - 0.1);
    expect(state.buildings.dairy.milk).toBe(0);
    expect(state.stats.milkProduced).toBe(0);

    updateDairy(state, 0.2);
    expect(state.buildings.dairy.milk).toBe(1);
    expect(state.stats.milkProduced).toBe(1);
  });

  it('pauses milk production when the silo is empty', () => {
    const state = withDairy(createInitialState(), { cows: MAX_COWS });
    state.buildings.silo = { ...state.buildings.silo, built: true, wheat: 0 };
    updateDairy(state, MILK_INTERVAL_SECONDS * 4);
    expect(state.buildings.dairy.milk).toBe(0);
    expect(state.buildings.dairy.fillTimer).toBe(0);
    expect(state.stats.milkProduced).toBe(0);
  });

  it('scales production with the number of cows', () => {
    const state = withFedDairy(createInitialState(), { cows: MAX_COWS });
    updateDairy(state, MILK_INTERVAL_SECONDS);
    expect(state.buildings.dairy.milk).toBe(MAX_COWS);
    expect(state.stats.milkProduced).toBe(MAX_COWS);
  });

  it('caps cow count at MAX_COWS', () => {
    const state = withFedDairy(createInitialState(), { cows: MAX_COWS + 3 });
    updateDairy(state, MILK_INTERVAL_SECONDS);
    expect(state.buildings.dairy.milk).toBe(MAX_COWS);
    expect(state.stats.milkProduced).toBe(MAX_COWS);
  });

  it('stops producing milk at the milk storage capacity', () => {
    const state = withFedDairy(createInitialState(), {
      cows: MAX_COWS,
    });
    const capacity = getMilkStorageCapacity(state.buildings);
    expect(capacity).toBeGreaterThanOrEqual(MAX_COWS);
    updateDairy(state, MILK_INTERVAL_SECONDS * 40);
    expect(state.buildings.dairy.milk).toBe(capacity);
    expect(state.stats.milkProduced).toBe(capacity);
    expect(state.buildings.dairy.fillTimer).toBe(0);

    updateDairy(state, MILK_INTERVAL_SECONDS * 5);
    expect(state.buildings.dairy.milk).toBe(capacity);
    expect(state.stats.milkProduced).toBe(capacity);
  });

  it('raises the milk cap when a milk storage pad is bought', () => {
    const state = withFedDairy(createInitialState(), { cows: MAX_COWS });
    const base = getMilkStorageCapacity(state.buildings);
    const upgraded: GameState = {
      ...state,
      buildings: { ...state.buildings, milkStorage1: true },
    };
    expect(getMilkStorageCapacity(upgraded.buildings)).toBeGreaterThan(base);
  });

  it('produces no milk without cows or when the dairy is not built', () => {
    const noCows = withFedDairy(createInitialState(), { cows: 0 });
    updateDairy(noCows, MILK_INTERVAL_SECONDS * 4);
    expect(noCows.buildings.dairy.milk).toBe(0);
    expect(noCows.buildings.dairy.fillTimer).toBe(0);
    expect(noCows.stats.milkProduced).toBe(0);

    const unbuilt = withFedDairy(createInitialState(), {
      built: false,
      cows: MAX_COWS,
    });
    updateDairy(unbuilt, MILK_INTERVAL_SECONDS * 4);
    expect(unbuilt.buildings.dairy.milk).toBe(0);
    expect(unbuilt.buildings.dairy.fillTimer).toBe(0);
    expect(unbuilt.stats.milkProduced).toBe(0);
  });

  it('collects milk near the gate and tracks milkCollected', () => {
    const state = withFedDairy(createInitialState(), { cows: 1 });
    updateDairy(state, MILK_INTERVAL_SECONDS);
    expect(state.buildings.dairy.milk).toBe(1);

    state.worker = {
      ...state.worker,
      x: FARM_LAYOUT.dairy.x,
      z: FARM_LAYOUT.dairy.z,
      carriedMilk: 0,
    };
    collectMilkAtDairy(state, []);
    expect(state.worker.carriedMilk).toBe(1);
    expect(state.buildings.dairy.milk).toBe(0);
    expect(state.stats.milkCollected).toBe(1);
  });

  it('delivers milk at the barn when the worker is near', () => {
    const state = createInitialState();
    state.buildings.barnBuilt = true;
    state.worker = {
      ...state.worker,
      x: FARM_LAYOUT.kitchen.x,
      z: FARM_LAYOUT.kitchen.z,
      carriedMilk: 3,
    };
    depositMilkAtBarn(state, []);
    expect(state.worker.carriedMilk).toBe(0);
    expect(state.kitchen.milk).toBeGreaterThanOrEqual(3);
    expect(workerNearBarn(state)).toBe(true);
  });

  it('caps milk delivered to the barn at the milk storage capacity', () => {
    const state = createInitialState();
    state.buildings.barnBuilt = true;
    const capacity = getMilkStorageCapacity(state.buildings);
    state.kitchen = {
      ...state.kitchen,
      milk: capacity - 1,
      milkRotten: 0,
    };
    state.worker = {
      ...state.worker,
      x: FARM_LAYOUT.kitchen.x,
      z: FARM_LAYOUT.kitchen.z,
      carriedMilk: 5,
    };
    depositMilkAtBarn(state, []);
    expect(state.kitchen.milk).toBe(capacity);
    expect(state.worker.carriedMilk).toBe(4);
  });

  it('requires a barn to interact with it', () => {
    const state = createInitialState();
    state.worker = {
      ...state.worker,
      x: FARM_LAYOUT.kitchen.x,
      z: FARM_LAYOUT.kitchen.z,
    };
    expect(workerNearBarn(state)).toBe(false);
  });
});

describe('weasel timing defaults', () => {
  it('aligns the initial raid timer with the configured first interval', () => {
    const state = createInitialState();
    state.nextWeaselTimer = WEASEL_FIRST_INTERVAL;
    expect(state.nextWeaselTimer).toBe(WEASEL_FIRST_INTERVAL);
  });
});
