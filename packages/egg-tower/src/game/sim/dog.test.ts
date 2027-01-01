import { simulationConfig } from '#/config';
import { getDogHousePoint } from '#/game/layout/positions';
import { getPurchaseStations } from '#/game/stations/index';
import { stepMany, withBarn } from '#/game/test-helpers';
import type { GameState } from '#/game/types';
import { isDogActive, updateDog } from './dog';
import { createInitialState } from './simulation';

function withDogHouse(state: GameState): GameState {
  return {
    ...state,
    purchases: { ...state.purchases, 'dog-house': 1 },
  };
}

function withDog(state: GameState): GameState {
  return {
    ...state,
    purchases: { ...state.purchases, 'dog-house': 1, dog: 1 },
  };
}

function quiet(state: GameState): GameState {
  return { ...state, nextWeaselTimer: 9999 };
}

describe('the farm dog', () => {
  it('offers the dog purchase only after the dog house is built', () => {
    const base = quiet(createInitialState());
    expect(getPurchaseStations(base).find((s) => s.id === 'dog')).toMatchObject(
      { locked: true },
    );

    const house = withDogHouse(base);
    const dogStation = getPurchaseStations(house).find((s) => s.id === 'dog');
    expect(dogStation).toBeDefined();
    expect(dogStation?.kind).toBe('dog');
    expect(dogStation?.locked).toBe(false);

    const bought: GameState = {
      ...house,
      purchases: { ...house.purchases, dog: 1 },
    };
    expect(getPurchaseStations(bought).some((s) => s.id === 'dog')).toBe(false);
  });

  it('does not move or show before it is bought', () => {
    const house = quiet(withDogHouse(withBarn(createInitialState())));
    expect(isDogActive(house)).toBe(false);
    const before = { ...house.dog };
    const next = stepMany(house, 10);
    expect(next.dog).toEqual(before);
    // The dog house alone is not enough; the dog stays parked at its pad.
    expect(next.dog.x).toBe(getDogHousePoint().x);
  });

  it('roams the walkable farm once bought, deterministically from the same seed', () => {
    const state = quiet(withDog(withBarn(createInitialState())));
    const start = { ...state.dog };
    const first = stepMany(state, 12);
    const second = stepMany(state, 12);
    expect(second.dog).toEqual(first.dog);
    expect(second.rngState).toBe(first.rngState);
    expect(
      Math.hypot(first.dog.x - start.x, first.dog.z - start.z),
    ).toBeGreaterThan(0.5);
    expect(['dog-walk', 'dog-run', 'dog-sit']).toContain(first.dog.goal);
  });

  it('rests after a leg and starts a new one', () => {
    const state = quiet(withDog(withBarn(createInitialState())));
    let current = state;
    let sawWalking = false;
    let sawRest = false;
    const dt = 0.05;
    for (let index = 0; index < Math.ceil(40 / dt); index += 1) {
      current = { ...current, dog: { ...current.dog } };
      updateDog(current, dt);
      if (current.dog.goal === 'dog-walk' || current.dog.goal === 'dog-run') {
        sawWalking = true;
      }
      if (sawWalking && current.dog.goal === 'dog-sit') {
        sawRest = true;
        break;
      }
    }
    expect(sawWalking).toBe(true);
    expect(sawRest).toBe(true);
  });

  it('stops wandering at its pad when the dog is not bought', () => {
    const state = quiet(withDogHouse(withBarn(createInitialState())));
    let current = state;
    for (let index = 0; index < 200; index += 1) {
      current = { ...current, dog: { ...current.dog } };
      updateDog(current, 0.05);
    }
    expect(current.dog.x).toBe(getDogHousePoint().x);
    expect(current.dog.z).toBe(getDogHousePoint().z);
    expect(simulationConfig.dog.catFleeRadius).toBeGreaterThan(0);
  });
});

describe('cat fleeing from the dog', () => {
  function withCatAndDog(state: GameState): GameState {
    return {
      ...withDog(state),
      automation: { ...state.automation, cat: true },
    };
  }

  it('makes the cat run away when the dog comes close', () => {
    const base = quiet(withCatAndDog(withBarn(createInitialState())));
    // Put the cat and dog right next to each other, dog at the edge of flee.
    const state: GameState = {
      ...base,
      employees: {
        ...base.employees,
        cat: { ...base.employees.cat, x: 0, z: 0, goal: 'cat-sit', timer: 5 },
      },
      dog: { ...base.dog, x: 1, z: 0 },
    };
    const next = stepMany(state, 0.1);
    expect(next.employees.cat.goal).toBe('cat-flee');
    // The cat runs: it gets farther from the dog.
    const after = stepMany(next, 1);
    expect(
      Math.hypot(
        after.employees.cat.x - after.dog.x,
        after.employees.cat.z - after.dog.z,
      ),
    ).toBeGreaterThan(
      Math.hypot(
        next.employees.cat.x - next.dog.x,
        next.employees.cat.z - next.dog.z,
      ),
    );
  });

  it('keeps the cat calm when the dog is far away or not bought', () => {
    const base = quiet(withCatAndDog(withBarn(createInitialState())));
    const state: GameState = {
      ...base,
      employees: {
        ...base.employees,
        cat: { ...base.employees.cat, x: 0, z: 0, goal: 'cat-sit', timer: 5 },
      },
      dog: { ...base.dog, x: 999, z: 999 },
    };
    const next = stepMany(state, 0.1);
    expect(next.employees.cat.goal).toBe('cat-sit');

    // Without a dog purchase the same close dog position means nothing.
    const noDog: GameState = {
      ...state,
      purchases: { ...state.purchases, dog: 0 },
      dog: { ...state.dog, x: 0, z: 0 },
    };
    expect(stepMany(noDog, 0.1).employees.cat.goal).toBe('cat-sit');
  });

  it('does not flap at the boundary while the dog hovers outside the flee radius', () => {
    const base = quiet(withCatAndDog(withBarn(createInitialState())));
    const state: GameState = {
      ...base,
      employees: {
        ...base.employees,
        cat: {
          ...base.employees.cat,
          x: 0,
          z: 0,
          goal: 'cat-sit',
          fleeTimer: 0,
          destination: null,
          path: [],
          timer: 5,
        },
      },
      dog: { ...base.dog, x: 4, z: 0 },
    };
    // Just outside the flee radius: the cat keeps sitting.
    let next = stepMany(state, 0.1);
    expect(next.employees.cat.goal).toBe('cat-sit');
    // Inside the flee radius: it starts running.
    const close: GameState = { ...next, dog: { ...next.dog, x: 2, z: 0 } };
    next = stepMany(close, 0.1);
    expect(next.employees.cat.goal).toBe('cat-flee');
  });
});

describe('buying the dog through the station flow', () => {
  it('purchases the dog from its pad once the dog house exists', () => {
    const state = withDogHouse(quiet(withBarn(createInitialState())));
    const station = getPurchaseStations(state).find((s) => s.id === 'dog');
    if (!station) throw new Error('missing dog station');
    const rich: GameState = { ...state, coins: station.cost + 50 };
    const placed: GameState = {
      ...rich,
      worker: { ...rich.worker, x: station.x, z: station.z },
    };
    const next = stepMany(placed, 6);
    expect(next.purchases.dog).toBe(1);
    expect(getPurchaseStations(next).some((s) => s.id === 'dog')).toBe(false);
  });
});
