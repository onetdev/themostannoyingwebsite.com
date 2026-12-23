import { getDerivedStats, MAX_STEP_SECONDS } from '../config';
import { getStandProduct } from '../economy/goods';
import { place, stepMany, withBarn } from '../test-helpers';
import type { GameState, OrderLine, SimulationEvent } from '../types';
import { createInitialState } from './create-state';
import { createQueueCustomer, getFrontCustomer } from './sim-customers';
import { sellStandToCustomer, sellToCustomer } from './sim-sales';
import { stepSimulation } from './simulation';

/** Base-only L00 sale prices ($/unit); no market/kitchen/worker multipliers. */
const BASE_PRICE = {
  rawEgg: 3,
  cookedEgg: 7,
  bread: 14,
  milk: 6,
  cheese: 18,
  butter: 11,
} as const;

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

function withStarFront(state: GameState): GameState {
  const front = state.market.customers[0];
  if (!front) {
    throw new Error('expected a front customer');
  }
  return {
    ...state,
    market: {
      ...state.market,
      customers: [
        { ...front, isStar: true },
        ...state.market.customers.slice(1),
      ],
    },
  };
}

function saleEvent(events: SimulationEvent[]) {
  const sale = events.find((event) => event.type === 'sale');
  return sale?.type === 'sale' ? sale : undefined;
}

describe('sellToCustomer', () => {
  it('sells from the stand stock at the base raw-egg price', () => {
    const state = withFrontOrder(
      createInitialState(),
      [{ product: 'rawEgg', count: 2, remaining: 2 }],
      { raw: 3 },
    );
    const startCoins = state.coins;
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
    expect(saleEvent(events)?.gross).toBe(BASE_PRICE.rawEgg * 2);
    expect(state.coins - startCoins).toBe(BASE_PRICE.rawEgg * 2);
  });

  it('sells from worker carry and falls back to the stand for specialty goods', () => {
    const base = withBarn(createInitialState());
    const state = withFrontOrder(
      base,
      [
        { product: 'rawEgg', count: 1, remaining: 1 },
        { product: 'bread', count: 1, remaining: 1 },
      ],
      { raw: 4, bread: 1 },
    );
    state.worker = { ...state.worker, carriedRaw: 1 };
    const events: SimulationEvent[] = [];
    const sold = sellToCustomer({
      state,
      user: 'worker',
      maxToSell: 2,
      events,
    });
    expect(sold).toBe(true);
    expect(state.worker.carriedRaw).toBe(0);
    expect(state.market.stand.bread).toBe(0);
    expect(state.market.customers[0]?.served).toBe(true);
    expect(saleEvent(events)?.gross).toBe(BASE_PRICE.rawEgg + BASE_PRICE.bread);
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
    const startCoins = state.coins;
    expect(sellStandToCustomer(state, [])).toBe(true);
    expect(state.market.stand.raw).toBe(0);
    expect(state.coins - startCoins).toBe(BASE_PRICE.rawEgg);
  });

  it('supports partial fulfillment and only charges for sold units', () => {
    const state = withFrontOrder(
      createInitialState(),
      [{ product: 'rawEgg', count: 3, remaining: 3 }],
      { raw: 2 },
    );
    const startCoins = state.coins;
    const events: SimulationEvent[] = [];
    const sold = sellToCustomer({
      state,
      user: 'stand',
      maxToSell: 3,
      events,
    });
    expect(sold).toBe(true);
    expect(state.market.stand.raw).toBe(0);
    const customer = state.market.customers[0];
    expect(customer?.remaining).toBe(1);
    expect(customer?.order[0]?.remaining).toBe(1);
    expect(customer?.served).toBe(false);
    expect(customer?.phase).toBe('waiting');
    expect(state.stats.customersServed).toBe(0);
    expect(state.coins - startCoins).toBeCloseTo(BASE_PRICE.rawEgg * 2, 5);
    expect(saleEvent(events)?.gross).toBeCloseTo(BASE_PRICE.rawEgg * 2, 5);

    // Filling the last unit finishes the customer.
    state.market.stand.raw = 1;
    expect(sellToCustomer({ state, user: 'stand', maxToSell: 3 })).toBe(true);
    expect(customer?.remaining).toBe(0);
    expect(customer?.served).toBe(true);
    expect(customer?.phase).toBe('leaving');
    expect(state.stats.customersServed).toBe(1);
  });

  it('keeps a partially fulfilled order open while patience ticks', () => {
    const state = withFrontOrder(
      createInitialState(),
      [{ product: 'rawEgg', count: 3, remaining: 3 }],
      { raw: 1 },
    );
    sellToCustomer({ state, user: 'stand', maxToSell: 3 });
    const atSlot = place(state, {
      x: state.market.x,
      z: state.market.z + 0.9,
    });
    const ticked = stepMany(
      { ...atSlot, market: { ...atSlot.market, nextCustomerTimer: 999 } },
      2,
    );
    const front = ticked.market.customers[0];
    expect(front?.remaining).toBe(2);
    expect(front?.phase).toBe('waiting');
    expect(front?.anger).toBeGreaterThan(0);
    expect(front?.served).toBe(false);
  });

  it('charges only worker-carried units sold on a partial order', () => {
    const state = withFrontOrder(createInitialState(), [
      { product: 'rawEgg', count: 3, remaining: 3 },
    ]);
    state.worker = { ...state.worker, carriedRaw: 1 };
    const events: SimulationEvent[] = [];
    expect(
      sellToCustomer({ state, user: 'worker', maxToSell: 3, events }),
    ).toBe(true);
    expect(state.worker.carriedRaw).toBe(0);
    expect(state.market.customers[0]?.remaining).toBe(2);
    expect(saleEvent(events)?.gross).toBeCloseTo(BASE_PRICE.rawEgg, 5);
  });

  it('interchanges raw and cooked eggs across partial lines', () => {
    const state = withFrontOrder(
      createInitialState(),
      [
        { product: 'cookedEgg', count: 2, remaining: 2 },
        { product: 'rawEgg', count: 1, remaining: 1 },
      ],
      { cooked: 1, raw: 1 },
    );
    expect(sellToCustomer({ state, user: 'stand', maxToSell: 3 })).toBe(true);
    expect(state.market.stand.cooked).toBe(0);
    expect(state.market.stand.raw).toBe(0);
    const customer = state.market.customers[0];
    expect(customer?.order[0]?.remaining).toBe(0);
    expect(customer?.order[1]?.remaining).toBe(1);
    expect(customer?.remaining).toBe(1);
    expect(customer?.served).toBe(false);
  });

  it('clears the remaining order and leaves angry when patience runs out', () => {
    const state = withFrontOrder(
      createInitialState(),
      [
        { product: 'rawEgg', count: 2, remaining: 2 },
        { product: 'milk', count: 1, remaining: 1 },
      ],
      { raw: 1 },
    );
    sellToCustomer({ state, user: 'stand', maxToSell: 1 });
    const derived = getDerivedStats(state.upgrades);
    const atSlot = place(state, {
      x: state.market.x,
      z: state.market.z + 0.9,
    });
    const angry = stepMany(
      {
        ...atSlot,
        market: { ...atSlot.market, nextCustomerTimer: 999 },
        coops: atSlot.coops.map((coop) => ({ ...coop, hens: 0 })),
      },
      derived.customerPatience + 0.5,
    );
    const front = angry.market.customers.find((c) => c.id === 1);
    expect(front?.phase).toBe('leaving');
    expect(front?.leaveReason).toBe('angry');
    expect(front?.served).toBe(false);
    expect(front?.remaining).toBe(0);
    expect(front?.order.every((line) => line.remaining === 0)).toBe(true);
    expect(angry.stats.customersServed).toBe(0);
  });

  it('sells milk at the base milk price from the stand', () => {
    const state = withFrontOrder(
      createInitialState(),
      [{ product: 'milk', count: 2, remaining: 2 }],
      { milk: 2 },
    );
    const startCoins = state.coins;
    const events: SimulationEvent[] = [];
    expect(sellToCustomer({ state, user: 'stand', maxToSell: 2, events })).toBe(
      true,
    );
    expect(state.market.stand.milk).toBe(0);
    expect(saleEvent(events)?.gross).toBeCloseTo(BASE_PRICE.milk * 2, 5);
    expect(state.coins - startCoins).toBeCloseTo(BASE_PRICE.milk * 2, 5);
    expect(state.stats.milkSold).toBe(2);
  });

  it('prices every specialty good from the base table', () => {
    const products = ['bread', 'milk', 'cheese', 'butter'] as const;
    for (const product of products) {
      const state = withFrontOrder(
        createInitialState(),
        [{ product, count: 1, remaining: 1 }],
        { [product]: 1 },
      );
      const startCoins = state.coins;
      const events: SimulationEvent[] = [];
      expect(
        sellToCustomer({ state, user: 'stand', maxToSell: 1, events }),
      ).toBe(true);
      expect(saleEvent(events)?.gross).toBe(BASE_PRICE[product]);
      expect(state.coins - startCoins).toBe(BASE_PRICE[product]);
    }
  });

  it('keeps base prices when the kitchen/coop/silo/harvester tracks are maxed', () => {
    const upgraded: GameState = {
      ...createInitialState(),
      upgrades: {
        kitchen: 3,
        coldCellar: 3,
        coop: 3,
        silo: 3,
        harvester: 3,
        trash: 3,
      },
    };
    const baseState = withFrontOrder(
      createInitialState(),
      [{ product: 'cookedEgg', count: 1, remaining: 1 }],
      { cooked: 1 },
    );
    const maxState = withFrontOrder(
      upgraded,
      [{ product: 'cookedEgg', count: 1, remaining: 1 }],
      { cooked: 1 },
    );
    const baseEvents: SimulationEvent[] = [];
    const maxEvents: SimulationEvent[] = [];
    sellToCustomer({
      state: baseState,
      user: 'stand',
      maxToSell: 1,
      events: baseEvents,
    });
    sellToCustomer({
      state: maxState,
      user: 'stand',
      maxToSell: 1,
      events: maxEvents,
    });
    expect(saleEvent(baseEvents)?.gross).toBe(BASE_PRICE.cookedEgg);
    expect(saleEvent(maxEvents)?.gross).toBe(BASE_PRICE.cookedEgg);
  });

  it('includes the data-center multiplier in sale gross', () => {
    const state = withFrontOrder(
      { ...createInitialState(), dataCenterLevel: 5 },
      [{ product: 'rawEgg', count: 1, remaining: 1 }],
      { raw: 1 },
    );
    const events: SimulationEvent[] = [];
    expect(
      sellToCustomer({
        state,
        user: 'stand',
        maxToSell: 1,
        events,
      }),
    ).toBe(true);
    expect(saleEvent(events)?.gross).toBeCloseTo(BASE_PRICE.rawEgg * 1.5, 5);
  });

  it('doubles a star customer sale', () => {
    const plain = withFrontOrder(
      createInitialState(),
      [{ product: 'rawEgg', count: 1, remaining: 1 }],
      { raw: 3 },
    );
    const star = withStarFront(
      withFrontOrder(
        createInitialState(),
        [{ product: 'rawEgg', count: 1, remaining: 1 }],
        { raw: 3 },
      ),
    );
    const plainEvents: SimulationEvent[] = [];
    const starEvents: SimulationEvent[] = [];
    sellToCustomer({
      state: plain,
      user: 'stand',
      maxToSell: 1,
      events: plainEvents,
    });
    sellToCustomer({
      state: star,
      user: 'stand',
      maxToSell: 1,
      events: starEvents,
    });
    expect(saleEvent(plainEvents)?.gross).toBe(BASE_PRICE.rawEgg);
    expect(saleEvent(starEvents)?.gross).toBe(BASE_PRICE.rawEgg * 2);
    expect(star.stats.coinsEarned).toBeGreaterThan(plain.stats.coinsEarned);
  });

  it('garnishes the active loan from a sale and keeps the rest', () => {
    const state = withFrontOrder(
      createInitialState(),
      [{ product: 'cheese', count: 1, remaining: 1 }],
      { cheese: 1 },
    );
    state.loans = [
      { id: 'medium', remaining: 3_000, paid: 0, milestonesReached: 0 },
    ];
    const startCoins = state.coins;
    const events: SimulationEvent[] = [];
    expect(sellToCustomer({ state, user: 'stand', maxToSell: 1, events })).toBe(
      true,
    );
    const sale = saleEvent(events);
    expect(sale?.gross).toBe(BASE_PRICE.cheese);
    expect(sale?.garnish).toBeCloseTo(BASE_PRICE.cheese * 0.25, 5);
    expect(sale?.wallet).toBeCloseTo(BASE_PRICE.cheese * 0.75, 5);
    expect(state.coins - startCoins).toBeCloseTo(BASE_PRICE.cheese * 0.75, 5);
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
