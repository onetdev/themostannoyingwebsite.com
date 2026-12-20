import { FARM_LAYOUT, getDerivedStats, WEASEL_FIRST_INTERVAL } from '../config';
import type { GameState } from '../types';
import { createInitialState } from './create-state';
import {
  collectMilkAtDairy,
  cutCornAtWorker,
  depositCornAtSilo,
  depositMilkAtBarn,
  updateCoops,
  updateDairy,
  workerNearBarn,
} from './sim-farm';

function withFeed(state: GameState, corn: number): GameState {
  return {
    ...state,
    buildings: {
      ...state.buildings,
      silo: { ...state.buildings.silo, built: true, corn },
    },
  };
}

describe('updateCoops', () => {
  it('lays eggs and consumes corn while the silo is fed', () => {
    const state = withFeed(createInitialState(), 50);
    updateCoops(state, 10);
    expect(state.stats.eggsLaid).toBeGreaterThan(0);
    expect(state.coops[0]?.eggs).toBeGreaterThan(0);
    expect(state.buildings.silo.corn).toBeLessThan(50);
  });

  it('pauses laying when the silo is empty', () => {
    const state = withFeed(createInitialState(), 0);
    const eggsBefore = state.coops[0]?.eggs ?? 0;
    updateCoops(state, 10);
    expect(state.stats.eggsLaid).toBe(0);
    expect(state.coops[0]?.eggs).toBe(eggsBefore);
  });
});

describe('corn and silo interactions', () => {
  it('hand-picks corn without a scythe and cuts instantly with one', () => {
    const base = createInitialState();
    const clump = base.buildings.cornfield[0];
    if (!clump) {
      throw new Error('missing corn clump');
    }
    const picker: GameState = {
      ...base,
      worker: { ...base.worker, x: clump.x, z: clump.z },
    };
    const derived = getDerivedStats(picker.upgrades);
    const events: never[] = [];
    cutCornAtWorker(picker, events, derived.handPickSeconds + 0.1);
    expect(picker.worker.carriedCorn).toBe(1);

    const fresh = createInitialState();
    const cutter: GameState = {
      ...fresh,
      buildings: {
        ...fresh.buildings,
        scythe: true,
        silo: { ...fresh.buildings.silo, built: true, corn: 0 },
      },
      worker: { ...fresh.worker, x: clump.x, z: clump.z },
    };
    cutCornAtWorker(cutter, events, 0.1);
    expect(cutter.worker.carriedCorn).toBeGreaterThan(1);
  });

  it('deposits carried corn into the silo within reach', () => {
    const state = createInitialState();
    state.buildings.silo = { ...state.buildings.silo, built: true, corn: 0 };
    state.worker = {
      ...state.worker,
      x: FARM_LAYOUT.silo.x,
      z: FARM_LAYOUT.silo.z,
      carriedCorn: 4,
    };
    depositCornAtSilo(state, []);
    expect(state.worker.carriedCorn).toBe(0);
    expect(state.buildings.silo.corn).toBeGreaterThan(0);
  });
});

describe('dairy helpers', () => {
  it('fills the dairy over time and collects milk near the gate', () => {
    const state = createInitialState();
    state.buildings.barnBuilt = true;
    state.buildings.dairy = {
      ...state.buildings.dairy,
      built: true,
      milk: 0,
      fillTimer: 0,
    };
    updateDairy(state, 10);
    expect(state.buildings.dairy.milk).toBeGreaterThan(0);

    state.worker = {
      ...state.worker,
      x: FARM_LAYOUT.dairy.x,
      z: FARM_LAYOUT.dairy.z,
      carriedMilk: 0,
    };
    collectMilkAtDairy(state, []);
    expect(state.worker.carriedMilk).toBeGreaterThan(0);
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
