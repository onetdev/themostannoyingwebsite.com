import { getDerivedStats, MAX_STEP_SECONDS } from '../config';
import { place, stepMany, withBarn } from '../test-helpers';
import type { CustomerState, GameState, ProductId } from '../types';
import { createInitialState } from './create-state';
import {
  buildCustomerOrder,
  createQueueCustomer,
  dismissCustomerQueue,
  orderProductsForState,
  updateMarketing,
} from './sim-customers';
import { stepSimulation } from './simulation';

function withBakery(state: GameState): GameState {
  return {
    ...state,
    buildings: { ...state.buildings, bakery: true },
  };
}

function withDairy(state: GameState): GameState {
  return {
    ...state,
    buildings: {
      ...state.buildings,
      dairy: {
        ...state.buildings.dairy,
        built: true,
      },
    },
  };
}

describe('customer order product filtering', () => {
  it('orders only raw eggs on a fresh farm without the barn', () => {
    const state = createInitialState();
    expect(orderProductsForState(state)).toEqual(['rawEgg']);
    const order = buildCustomerOrder(2, orderProductsForState(state));
    expect(order.map((line) => line.product)).toEqual(['rawEgg']);
  });

  it('adds cooked eggs once the barn exists', () => {
    const state = withBarn(createInitialState());
    expect(orderProductsForState(state)).toEqual(['cookedEgg', 'rawEgg']);
    const order = buildCustomerOrder(2, orderProductsForState(state));
    expect(order.map((line) => line.product)).toEqual(['cookedEgg']);
  });

  it('adds bread with the bakery and milk, cheese and butter with the dairy', () => {
    const base = withBarn(createInitialState());
    const bakery = withBakery(base);
    expect(orderProductsForState(bakery)).toEqual([
      'cookedEgg',
      'rawEgg',
      'bread',
    ]);
    const dairy = withDairy(bakery);
    expect(orderProductsForState(dairy)).toEqual([
      'cookedEgg',
      'rawEgg',
      'bread',
      'milk',
      'cheese',
      'butter',
    ]);
  });

  it('never requests unsupported goods from a fresh farm', () => {
    const state = createInitialState();
    const order = buildCustomerOrder(8, orderProductsForState(state));
    const products = order.map((line) => line.product);
    expect(products).not.toContain('bread');
    expect(products).not.toContain('milk');
    expect(products).not.toContain('cheese');
    expect(products).not.toContain('butter');
    expect(products.every((product) => product === 'rawEgg')).toBe(true);
  });

  it('ignores unsupported products passed directly to buildCustomerOrder', () => {
    const products: ProductId[] = ['rawEgg', 'wheat', 'flour'];
    const order = buildCustomerOrder(3, products);
    expect(order.map((line) => line.product)).not.toContain('wheat');
    expect(order.map((line) => line.product)).not.toContain('flour');
    expect(order.reduce((total, line) => total + line.count, 0)).toBe(3);
  });
});

describe('marketing campaign boost', () => {
  it('adds marketing order size only when the campaign is active', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const active = createQueueCustomer({
      id: 10,
      colorIndex: 0,
      isStar: false,
      derived,
      phase: 'waiting',
      slotIndex: 0,
      unlockedProducts: ['rawEgg'],
      marketingActive: true,
    });
    const expired = createQueueCustomer({
      id: 11,
      colorIndex: 0,
      isStar: false,
      derived,
      phase: 'waiting',
      slotIndex: 0,
      unlockedProducts: ['rawEgg'],
      marketingActive: false,
    });
    expect(active.demand).toBe(
      derived.customerDemand + derived.marketingOrderBonus,
    );
    expect(active.remaining).toBe(active.demand);
    expect(expired.demand).toBe(derived.customerDemand);
    expect(expired.remaining).toBe(derived.customerDemand);
  });

  it('adds the star chance bonus while marketing is active and not after expiry', () => {
    const base = createInitialState();
    const derived = getDerivedStats(base.upgrades);

    // First RNG draw from the initial seed is ~0.252: above the base 0.18
    // star chance, below the 0.30 boosted chance.
    const active = stepMany(
      {
        ...base,
        marketingRemaining: 30,
        market: { ...base.market, nextCustomerTimer: 0.05 },
      },
      0.1,
    );
    const spawnedActive = active.market.customers.find(
      (customer) => customer.id !== 1,
    );
    expect(spawnedActive?.isStar).toBe(true);

    const expired = stepMany(
      {
        ...base,
        marketingRemaining: 0,
        market: { ...base.market, nextCustomerTimer: 0.05 },
      },
      0.1,
    );
    const spawnedExpired = expired.market.customers.find(
      (customer) => customer.id !== 1,
    );
    expect(spawnedExpired?.isStar).toBe(false);
    expect(spawnedExpired?.demand).toBe(derived.customerDemand);

    const boostedDemand = active.market.customers.find(
      (customer) => customer.id !== 1,
    );
    expect(boostedDemand?.demand).toBe(
      derived.customerDemand + derived.marketingOrderBonus,
    );
  });

  it('decrements the campaign timer every tick and expires at zero', () => {
    const state = {
      ...createInitialState(),
      marketingRemaining: 1,
    };
    const halfway = stepMany(state, 0.5);
    expect(halfway.marketingRemaining).toBeCloseTo(0.5, 2);
    const expired = stepMany(halfway, 0.7);
    expect(expired.marketingRemaining).toBe(0);
    const clampedState = { ...state, marketingRemaining: 0 };
    updateMarketing(clampedState, 5);
    expect(clampedState.marketingRemaining).toBe(0);
  });

  it('uses base demand once the campaign has expired', () => {
    const base = createInitialState();
    const derived = getDerivedStats(base.upgrades);
    const expired = stepMany(
      {
        ...base,
        marketingRemaining: 0,
        market: { ...base.market, nextCustomerTimer: 0.05 },
      },
      0.1,
    );
    const spawned = expired.market.customers.find(
      (customer) => customer.id !== 1,
    );
    expect(spawned?.demand).toBe(derived.customerDemand);
  });
});

describe('customer patience and partial orders', () => {
  it('keeps patience ticking while an order is partially fulfilled', () => {
    const state = createInitialState();
    const near = place(state, { x: 0, z: 1.2 });
    const ticked = stepSimulation(
      near,
      { move: { x: 0, z: 0 } },
      MAX_STEP_SECONDS,
    );
    const front = ticked.market.customers[0];
    expect(front?.anger).toBeGreaterThan(0);
    expect(front?.phase).toBe('waiting');
  });
});

describe('dismissing the queue', () => {
  it('clears waiting and walking customers without recording a sale', () => {
    const state = createInitialState();
    const derived = getDerivedStats(state.upgrades);
    const walking = createQueueCustomer({
      id: 20,
      colorIndex: 1,
      isStar: false,
      derived,
      phase: 'walking',
      slotIndex: 1,
    });
    const leaving = {
      ...(state.market.customers[0] as CustomerState),
      id: 21,
      phase: 'leaving' as const,
      leaveReason: 'served' as const,
    };
    const loaded: GameState = {
      ...state,
      market: {
        ...state.market,
        customers: [...state.market.customers, walking, leaving],
      },
    };
    const next: GameState = {
      ...loaded,
      market: { ...loaded.market, customers: [...loaded.market.customers] },
    };
    const dismissed = dismissCustomerQueue(next);
    expect(dismissed).toBe(2);
    expect(next.market.customers).toHaveLength(1);
    expect(next.market.customers[0]?.id).toBe(21);
    expect(next.stats.eggsSold).toBe(0);
    expect(next.stats.customersServed).toBe(0);
  });
});
