import { getDerivedStats, MAX_STEP_SECONDS } from '../config';
import { getStandProduct } from '../economy/goods';
import { place, withBarn } from '../test-helpers';
import type { GameState, OrderLine, SimulationEvent } from '../types';
import { createInitialState } from './create-state';
import { createQueueCustomer, getFrontCustomer } from './sim-customers';
import { sellStandToCustomer, sellToCustomer } from './sim-sales';
import { stepSimulation } from './simulation';

function withFrontOrder(
  state: GameState,
  order: OrderLine[],
  overrides: Partial<GameState['market']['stand']> = {},
): GameState {
  const base = getFrontCustomer(state.market);
  const front =
    base ??
    createQueueCustomer({
      id: state.market.nextCustomerId,
      colorIndex: 0,
      isStar: false,
      derived: getDerivedStats(state.upgrades),
      phase: 'waiting',
      slotIndex: 0,
      unlockedProducts: ['rawEgg'],
    });
  const served: GameState['market']['customers'][number] = {
    ...front,
    phase: 'waiting',
    order: order.map((line) => ({ ...line })),
    remaining: order.reduce((total, line) => total + line.remaining, 0),
  };
  const others = state.market.customers.filter(
    (customer) => customer.id !== front.id,
  );
  return {
    ...state,
    market: {
      ...state.market,
      customers: [served, ...others],
      stand: { ...state.market.stand, ...overrides },
    },
  };
}

describe('sellToCustomer', () => {
  it('sells from the stand stock and pays without loans', () => {
    const state = withFrontOrder(
      createInitialState(),
      [{ product: 'rawEgg', count: 2, remaining: 2 }],
      { raw: 3 },
    );
    const events: SimulationEvent[] = [];
    const sold = sellToCustomer({
      state,
      user: 'stand',
      maxToSell: 2,
      events,
    });
    expect(sold).toBe(true);
    expect(getStandProduct(state.market.stand, 'rawEgg')).toBe(1);
    const customer = state.market.customers[0];
    expect(customer?.served).toBe(true);
    expect(customer?.phase).toBe('leaving');
    expect(state.coins).toBeGreaterThan(50);
    expect(events.some((event) => event.type === 'sale')).toBe(true);
  });

  it('sells from worker carry and falls back to the stand for specialty goods', () => {
    const base = withBarn(createInitialState());
    const state = withFrontOrder(
      base,
      [
        { product: 'rawEgg', count: 1, remaining: 1 },
        { product: 'cornbread', count: 1, remaining: 1 },
      ],
      { raw: 4, cornbread: 1 },
    );
    state.worker = { ...state.worker, carriedRaw: 1 };
    const sold = sellToCustomer({ state, user: 'worker', maxToSell: 2 });
    expect(sold).toBe(true);
    expect(state.worker.carriedRaw).toBe(0);
    expect(state.market.stand.cornbread).toBe(0);
    expect(state.market.customers[0]?.served).toBe(true);
  });

  it('returns false when the front customer has no open order', () => {
    const state = withFrontOrder(createInitialState(), [], { raw: 2 });
    expect(sellToCustomer({ state, user: 'stand', maxToSell: 1 })).toBe(false);
  });

  it('serves the front customer from the stand through sellStandToCustomer', () => {
    const state = withFrontOrder(
      createInitialState(),
      [{ product: 'rawEgg', count: 1, remaining: 1 }],
      { raw: 1 },
    );
    expect(sellStandToCustomer(state, [])).toBe(true);
    expect(state.market.stand.raw).toBe(0);
  });

  it('applies a star customer bonus', () => {
    const plain = withFrontOrder(
      createInitialState(),
      [{ product: 'rawEgg', count: 1, remaining: 1 }],
      { raw: 1 },
    );
    const star = withFrontOrder(
      createInitialState(),
      [{ product: 'rawEgg', count: 1, remaining: 1 }],
      { raw: 1 },
    );
    star.market.customers[0] = { ...star.market.customers[0]!, isStar: true };
    sellToCustomer({ state: plain, user: 'stand', maxToSell: 1 });
    sellToCustomer({ state: star, user: 'stand', maxToSell: 1 });
    expect(star.stats.coinsEarned).toBeGreaterThan(plain.stats.coinsEarned);
  });
});

describe('simulation customer sale flow', () => {
  it('serves a queued customer when the worker stands at the stand', () => {
    const state = withFrontOrder(
      createInitialState(),
      [{ product: 'rawEgg', count: 1, remaining: 1 }],
      { raw: 2 },
    );
    state.worker = { ...state.worker, carriedRaw: 1 };
    const atStand = place(state, {
      x: state.market.x,
      z: state.market.z + 0.9,
    });
    const next = stepSimulation(
      atStand,
      { move: { x: 0, z: 0 } },
      MAX_STEP_SECONDS,
    );
    expect(next.market.customers.some((customer) => customer.served)).toBe(
      true,
    );
  });
});
