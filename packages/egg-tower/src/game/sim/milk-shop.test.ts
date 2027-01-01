import { getMilkStorageCapacity } from '#/game/derived-stats';
import { getDairyGatePoint, STATION_POINTS } from '#/game/layout/positions';
import { getPurchaseStations } from '#/game/stations/index';
import { stepMany, withBarn } from '#/game/test-helpers';
import type { GameState } from '#/game/types';
import { fireEmployee } from './sim-employees';
import { createInitialState } from './simulation';

function quiet(state: GameState): GameState {
  return {
    ...state,
    nextWeaselTimer: 9999,
    market: { ...state.market, customers: [], nextCustomerTimer: 9999 },
  };
}

function withCattle(state: GameState, milk = 4): GameState {
  return {
    ...state,
    purchases: { ...state.purchases, barn: 1, 'cattle-area': 1 },
    buildings: {
      ...state.buildings,
      dairy: { ...state.buildings.dairy, cows: 2, milk },
    },
  };
}

describe('Milk Hand', () => {
  it('is offered only once the cattle area is built', () => {
    const base = quiet(createInitialState());
    expect(
      getPurchaseStations(base).some((s) => s.id === 'automation-milkHand'),
    ).toBe(false);
    const cattle = withCattle(base);
    expect(
      getPurchaseStations(cattle).some((s) => s.id === 'automation-milkHand'),
    ).toBe(true);
  });

  it('collects milk at the cattle gate and delivers it to the barn', () => {
    const state = quiet(withCattle(withBarn(createInitialState(), 20)));
    const hired: GameState = {
      ...state,
      automation: { ...state.automation, milkHand: true },
      employees: {
        ...state.employees,
        milkHand: {
          ...state.employees.milkHand,
          x: getDairyGatePoint().x,
          z: getDairyGatePoint().z,
        },
      },
    };
    const next = stepMany(hired, 30);
    expect(next.stats.milkCollected).toBeGreaterThan(0);
    expect(
      next.kitchen.milk + next.employees.milkHand.carriedMilk,
    ).toBeGreaterThan(0);
  });

  it('does not overfill the milk storage and waits with the rest of its load', () => {
    const state = quiet(withCattle(withBarn(createInitialState(), 20), 8));
    const capacity = getMilkStorageCapacity(state.purchases);
    const fullKitchen: GameState = {
      ...state,
      automation: { ...state.automation, milkHand: true },
      kitchen: { ...state.kitchen, milk: capacity },
      employees: {
        ...state.employees,
        milkHand: {
          ...state.employees.milkHand,
          carriedMilk: 4,
          x: STATION_POINTS.kitchen.x,
          z: STATION_POINTS.kitchen.z,
        },
      },
    };
    // The barn is full: the carried load is not deposited and stays with the
    // hand instead of overflowing storage.
    let next = stepMany(fullKitchen, 3);
    expect(next.kitchen.milk).toBe(capacity);
    expect(next.employees.milkHand.carriedMilk).toBe(4);

    // Room opens while the hand is back at the barn: the load is deposited up
    // to the free room.
    next = stepMany(
      {
        ...next,
        kitchen: { ...next.kitchen, milk: capacity - 2 },
        employees: {
          ...next.employees,
          milkHand: {
            ...next.employees.milkHand,
            x: STATION_POINTS.kitchen.x,
            z: STATION_POINTS.kitchen.z,
            goal: 'idle',
            path: [],
            destination: null,
            timer: 0,
          },
        },
      },
      1,
    );
    expect(next.kitchen.milk).toBe(capacity);
    expect(next.employees.milkHand.carriedMilk).toBe(2);
  });

  it('returns carried milk to the dairy when fired', () => {
    const state = quiet(withCattle(withBarn(createInitialState(), 20), 0));
    const hired: GameState = {
      ...state,
      automation: { ...state.automation, milkHand: true },
      employees: {
        ...state.employees,
        milkHand: { ...state.employees.milkHand, carriedMilk: 3 },
      },
    };
    const fired = fireEmployee(hired, 'milkHand');
    expect(fired.automation.milkHand).toBe(false);
    expect(fired.employees.milkHand.carriedMilk).toBe(0);
    expect(fired.buildings.dairy.milk).toBe(3);
  });
});

describe('Shopkeeper', () => {
  it('staffs the stand so customers are served without the worker nearby', () => {
    const base = quiet(withCattle(withBarn(createInitialState(), 20)));
    const hired: GameState = {
      ...base,
      automation: { ...base.automation, shopkeeper: true },
      market: {
        ...base.market,
        stand: { ...base.market.stand, cooked: 5 },
        customers: [
          {
            ...base.market.customers[0],
            phase: 'waiting',
            remaining: 1,
            order: [{ product: 'cookedEgg', count: 1, remaining: 1 }],
          },
        ],
      },
      employees: {
        ...base.employees,
        shopkeeper: {
          ...base.employees.shopkeeper,
          x: STATION_POINTS.stand.x,
          z: STATION_POINTS.stand.z,
        },
      },
    };
    const next = stepMany(hired, 2);
    expect(next.stats.eggsSold).toBeGreaterThan(0);
    expect(next.market.stand.cooked).toBeLessThan(5);
  });

  it('does not staff the stand while wages are unpaid', () => {
    const base = quiet(withCattle(withBarn(createInitialState(), 20)));
    const unpaid: GameState = {
      ...base,
      automation: { ...base.automation, shopkeeper: true },
      accounting: { ...base.accounting, payrollUnpaid: true },
      market: {
        ...base.market,
        stand: { ...base.market.stand, cooked: 5 },
        customers: [
          {
            ...base.market.customers[0],
            phase: 'waiting',
            remaining: 1,
            order: [{ product: 'cookedEgg', count: 1, remaining: 1 }],
          },
        ],
      },
      employees: {
        ...base.employees,
        shopkeeper: {
          ...base.employees.shopkeeper,
          x: STATION_POINTS.stand.x,
          z: STATION_POINTS.stand.z,
        },
      },
    };
    const next = stepMany(unpaid, 2);
    expect(next.stats.eggsSold).toBe(0);
  });

  it('walks from its home to the stand', () => {
    const base = quiet(withCattle(withBarn(createInitialState(), 20)));
    const hired: GameState = {
      ...base,
      automation: { ...base.automation, shopkeeper: true },
    };
    const next = stepMany(hired, 10);
    const shopkeeper = next.employees.shopkeeper;
    expect(
      Math.hypot(
        shopkeeper.x - STATION_POINTS.stand.x,
        shopkeeper.z - STATION_POINTS.stand.z,
      ),
    ).toBeLessThan(2);
  });
});
