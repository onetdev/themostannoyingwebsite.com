import {
  COW_PRICE,
  LAMP_POSTS,
  LAMP_PRICE,
  MARKETING_COST,
  MARKETING_DURATION,
  MAX_COWS,
  PURCHASE_DWELL_SECONDS,
} from './config';
import { hasActiveLoan, takeLoan } from './economy';
import { createInitialState } from './sim/create-state';
import {
  getPurchaseStations,
  getStationBank,
  refundPurchasePad,
} from './stations';
import { buyStation, place, stepMany } from './test-helpers';
import type { GameState } from './types';

function dataCenterLocked(state: GameState): boolean {
  const station = getPurchaseStations(state).find(
    (entry) => entry.id === 'data-center',
  );
  if (!station) {
    throw new Error('expected the data-center pad');
  }
  return station.locked;
}

function findStation(state: GameState, id: string) {
  return getPurchaseStations(state).find((station) => station.id === id);
}

function withDairy(state: GameState): GameState {
  return {
    ...state,
    buildings: {
      ...state.buildings,
      dairy: { ...state.buildings.dairy, built: true, cows: 0 },
    },
  };
}

describe('egg tower automation and loan pads', () => {
  it('offers a trash collector pad once the laying requirement is met', () => {
    const state = createInitialState();
    const lockedPad = findStation(state, 'automation-autoTrash');
    expect(lockedPad?.locked).toBe(true);
    expect(lockedPad?.cost).toBe(180);

    const qualified: GameState = {
      ...state,
      stats: { ...state.stats, eggsLaid: 20 },
    };
    const unlockedPad = findStation(qualified, 'automation-autoTrash');
    expect(unlockedPad?.locked).toBe(false);
  });

  it('keeps the data center locked until a taken loan is repaid', () => {
    const state = createInitialState();
    expect(dataCenterLocked(state)).toBe(true);

    const indebted = takeLoan(state, 'small');
    expect(hasActiveLoan(indebted)).toBe(true);
    expect(dataCenterLocked(indebted)).toBe(true);

    const repaid: GameState = {
      ...indebted,
      loans: indebted.loans.map((loan) => ({
        ...loan,
        remaining: 0,
        paid: loan.remaining,
      })),
    };
    expect(dataCenterLocked(repaid)).toBe(false);
  });
});

describe('egg tower station registry', () => {
  it('offers the chicken area first, then coop pads after purchase, with no removed pads', () => {
    const state = createInitialState();
    const ids = getPurchaseStations(state).map((station) => station.id);
    expect(ids).not.toContain('upgrade-queue');
    expect(ids).not.toContain('upgrade-marketing');
    expect(ids).toContain('chicken-area');
    expect(ids).not.toContain('coop-0-hen');
    const built = buyStation(state, 'chicken-area');
    const builtIds = getPurchaseStations(built).map((station) => station.id);
    expect(builtIds).not.toContain('chicken-area');
    expect(builtIds).toContain('coop-0-hen');
    expect(builtIds).toContain('coop-0-quota');
    expect(builtIds).toContain('coop-0-storage');
    expect(builtIds.some((id) => id.startsWith('coop-1-'))).toBe(false);
    expect(built.coops[0]?.hens).toBe(2);
    expect(built.coops[0]?.eggs).toBe(1);
  });

  it('gates only egg picker and cook behind the barn', () => {
    const state = createInitialState();
    expect(findStation(state, 'automation-autoCollector')).toBeUndefined();
    expect(findStation(state, 'automation-autoCook')).toBeUndefined();
    // The stand carrier is not barn-gated.
    expect(findStation(state, 'automation-marketRunner')).toBeDefined();

    const withBarn: GameState = {
      ...state,
      buildings: { ...state.buildings, barnBuilt: true },
    };
    expect(findStation(withBarn, 'automation-autoCollector')).toBeDefined();
    expect(findStation(withBarn, 'automation-autoCook')).toBeDefined();
  });

  it('offers the marketing pad only while no campaign is active', () => {
    const state = createInitialState();
    const pad = findStation(state, 'marketing');
    expect(pad).toMatchObject({
      kind: 'marketing',
      cost: MARKETING_COST,
      locked: false,
    });

    const active: GameState = {
      ...state,
      marketingRemaining: MARKETING_DURATION - 1,
    };
    expect(findStation(active, 'marketing')).toBeUndefined();

    const expired: GameState = { ...active, marketingRemaining: 0 };
    expect(findStation(expired, 'marketing')).toBeDefined();
  });

  it('buys a marketing campaign, starts its timer and hides the pad', () => {
    const state = createInitialState();
    const bought = buyStation(state, 'marketing');
    // The campaign starts at MARKETING_DURATION and ticks down during the
    // purchase step, so it is still active but slightly below the full value.
    expect(bought.marketingRemaining).toBeGreaterThan(0);
    expect(bought.marketingRemaining).toBeLessThanOrEqual(MARKETING_DURATION);
    expect(bought.stats.upgradesBought).toBe(state.stats.upgradesBought + 1);
    expect(bought.purchaseBanks.marketing).toBeUndefined();
    expect(findStation(bought, 'marketing')).toBeUndefined();

    // Once the timer runs out the campaign pad is offered again.
    const expired: GameState = { ...bought, marketingRemaining: 0 };
    expect(findStation(expired, 'marketing')).toBeDefined();
  });

  it('offers one lamp pad per unbuilt lamp and buys it', () => {
    const state = createInitialState();
    const lamps = getPurchaseStations(state).filter(
      (station) => station.kind === 'lamp',
    );
    expect(lamps).toHaveLength(LAMP_POSTS.length);
    for (let index = 0; index < LAMP_POSTS.length; index += 1) {
      const pad = findStation(state, `lamp-${index}`);
      expect(pad).toMatchObject({ kind: 'lamp', cost: LAMP_PRICE });
    }

    const bought = buyStation(state, 'lamp-3');
    expect(bought.lamps[3]).toBe(true);
    expect(bought.lamps.filter(Boolean)).toHaveLength(1);
    expect(bought.stats.upgradesBought).toBe(state.stats.upgradesBought + 1);
    expect(bought.purchaseBanks['lamp-3']).toBeUndefined();
    expect(findStation(bought, 'lamp-3')).toBeUndefined();
    expect(findStation(bought, 'lamp-0')).toBeDefined();
  });

  it('offers the cow pad only when dairy is built and below capacity', () => {
    const state = createInitialState();
    expect(findStation(state, 'dairy-cow')).toBeUndefined();

    const dairy = withDairy(state);
    const pad = findStation(dairy, 'dairy-cow');
    expect(pad).toMatchObject({ kind: 'cow', cost: COW_PRICE, locked: false });

    const full: GameState = {
      ...dairy,
      buildings: {
        ...dairy.buildings,
        dairy: { ...dairy.buildings.dairy, cows: MAX_COWS },
      },
    };
    expect(findStation(full, 'dairy-cow')).toBeUndefined();
  });

  it('buys cows up to the dairy capacity', () => {
    const state = withDairy(createInitialState());
    const pad = findStation(state, 'dairy-cow');
    if (!pad) throw new Error('expected the dairy cow pad');
    // Exactly enough cash for one cow: the bank resets after the purchase.
    let next = stepMany(
      place({ ...state, coins: COW_PRICE }, pad),
      PURCHASE_DWELL_SECONDS + 4,
    );
    expect(next.buildings.dairy.cows).toBe(1);
    expect(next.purchaseBanks['dairy-cow']).toBeUndefined();
    let guard = 0;
    while (next.buildings.dairy.cows < MAX_COWS && guard < MAX_COWS) {
      // Step off the pad between purchases so the dwell starts fresh.
      next = buyStation(
        {
          ...next,
          worker: { ...next.worker, x: pad.x + 5, z: pad.z + 5 },
          purchaseDwell: null,
        },
        'dairy-cow',
      );
      guard += 1;
    }
    expect(next.buildings.dairy.cows).toBe(MAX_COWS);
    expect(findStation(next, 'dairy-cow')).toBeUndefined();
  });
});

describe('egg tower purchase pad refunds', () => {
  it('refunds a partially banked pad into the wallet and clears its bank', () => {
    const state = createInitialState();
    const pad = findStation(state, 'upgrade-worker');
    if (!pad) throw new Error('expected the worker pad');
    const partial: GameState = {
      ...state,
      coins: 10,
      purchaseBanks: { 'upgrade-worker': 20 },
      purchaseDwell: { stationId: 'upgrade-worker', elapsed: 1.2 },
    };
    expect(getStationBank(partial, 'upgrade-worker')).toBe(20);

    const { state: refunded, refunded: amount } = refundPurchasePad(
      partial,
      'upgrade-worker',
    );
    expect(amount).toBe(20);
    expect(refunded.coins).toBe(30);
    expect(refunded.purchaseBanks['upgrade-worker']).toBeUndefined();
    expect(refunded.purchaseDwell).toBeNull();
    expect(getStationBank(refunded, 'upgrade-worker')).toBe(0);
    // The original state is untouched (pure copy).
    expect(partial.coins).toBe(10);
    expect(partial.purchaseBanks['upgrade-worker']).toBe(20);
  });

  it('refunds coop pad bank fields by station id', () => {
    const state = createInitialState();
    const withQuotaBank: GameState = {
      ...state,
      coins: 5,
      coops: state.coops.map((coop, index) =>
        index === 0 ? { ...coop, quotaBank: 12.5 } : coop,
      ),
    };
    expect(getStationBank(withQuotaBank, 'coop-0-quota')).toBe(12.5);
    const { state: refunded, refunded: amount } = refundPurchasePad(
      withQuotaBank,
      'coop-0-quota',
    );
    expect(amount).toBe(12.5);
    expect(refunded.coins).toBe(17.5);
    expect(refunded.coops[0]?.quotaBank).toBe(0);
  });

  it('refunds a banked pad even when it is not currently offered', () => {
    const state = createInitialState();
    const active = {
      ...state,
      coins: 0,
      marketingRemaining: MARKETING_DURATION,
      purchaseBanks: { marketing: 15 },
    };
    expect(findStation(active, 'marketing')).toBeUndefined();
    const { state: refunded, refunded: amount } = refundPurchasePad(
      active,
      'marketing',
    );
    expect(amount).toBe(15);
    expect(refunded.coins).toBe(15);
    expect(refunded.purchaseBanks.marketing).toBeUndefined();
  });

  it('returns no refund for an unknown or empty station', () => {
    const state = createInitialState();
    const { state: same, refunded } = refundPurchasePad(state, 'unknown');
    expect(refunded).toBe(0);
    expect(same).toBe(state);
  });
});
