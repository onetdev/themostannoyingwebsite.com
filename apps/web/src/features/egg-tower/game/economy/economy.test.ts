import {
  getDerivedStats,
  getPurchaseBankRampMultiplier,
  PURCHASE_DWELL_SECONDS,
} from '../config';
import { createInitialState } from '../sim/create-state';
import {
  getPurchaseStations,
  getStationBank,
  refundPurchasePad,
} from '../stations';
import { place, stepMany } from '../test-helpers';
import type { ProductId, UpgradeLevels } from '../types';
import {
  applySaleProceeds,
  DATA_CENTER_PRICE_MULTIPLIER_PER_LEVEL,
  getDataCenterPriceMultiplier,
  getProductSalePrice,
} from './economy';

/** Full upgrade tracks: nothing here may raise a base-only sale price. */
function fullyUpgradedState(overrides: Partial<UpgradeLevels> = {}) {
  return {
    ...createInitialState(),
    upgrades: {
      kitchen: 3,
      coldCellar: 3,
      coop: 3,
      silo: 3,
      harvester: 3,
      trash: 3,
      ...overrides,
    },
  };
}

describe('product sale prices', () => {
  it('uses the L00 base-only price table', () => {
    const derived = getDerivedStats(createInitialState().upgrades);
    const prices: Record<string, number> = {
      rawEgg: 3,
      cookedEgg: 7,
      bread: 14,
      milk: 6,
      cheese: 18,
      butter: 11,
    };
    for (const [product, price] of Object.entries(prices)) {
      expect(getProductSalePrice(derived, product as ProductId)).toBe(price);
    }
  });

  it('never changes prices with kitchen/cold-cellar/coop/silo/harvester/trash levels', () => {
    const base = getDerivedStats(createInitialState().upgrades);
    const upgraded = getDerivedStats(fullyUpgradedState().upgrades);
    const products: ProductId[] = [
      'rawEgg',
      'cookedEgg',
      'bread',
      'milk',
      'cheese',
      'butter',
    ];
    for (const product of products) {
      expect(getProductSalePrice(upgraded, product)).toBe(
        getProductSalePrice(base, product),
      );
    }
  });

  it('prices ingredients and unknown products at zero', () => {
    const derived = getDerivedStats(createInitialState().upgrades);
    expect(getProductSalePrice(derived, 'wheat')).toBe(0);
    expect(getProductSalePrice(derived, 'flour')).toBe(0);
  });
});

describe('purchase bank rate', () => {
  it('stays flat at $12/s for every upgrade level (no worker-level term)', () => {
    const base = getDerivedStats(createInitialState().upgrades);
    const upgraded = getDerivedStats(fullyUpgradedState().upgrades);
    expect(base.purchaseBankRate).toBe(12);
    expect(upgraded.purchaseBankRate).toBe(12);
  });

  it('applies the documented ramp on top of the flat base rate', () => {
    const rate = getDerivedStats(
      createInitialState().upgrades,
    ).purchaseBankRate;
    expect(rate * getPurchaseBankRampMultiplier(0)).toBe(12);
    expect(rate * getPurchaseBankRampMultiplier(2)).toBeCloseTo(18, 5);
    expect(rate * getPurchaseBankRampMultiplier(6)).toBe(30);
    expect(rate * getPurchaseBankRampMultiplier(100)).toBe(30);
  });
});

describe('data center sale multiplier', () => {
  it('adds 10% per level and clamps between 0 and 5 levels', () => {
    expect(DATA_CENTER_PRICE_MULTIPLIER_PER_LEVEL).toBe(0.1);
    expect(getDataCenterPriceMultiplier(-2)).toBe(1);
    expect(getDataCenterPriceMultiplier(0)).toBe(1);
    expect(getDataCenterPriceMultiplier(1)).toBeCloseTo(1.1, 5);
    expect(getDataCenterPriceMultiplier(3)).toBeCloseTo(1.3, 5);
    expect(getDataCenterPriceMultiplier(5)).toBeCloseTo(1.5, 5);
    expect(getDataCenterPriceMultiplier(9)).toBeCloseTo(1.5, 5);
  });

  it('boosts sale proceeds by the data center multiplier', () => {
    const plain = createInitialState();
    plain.loans = [];
    const tower = { ...plain, dataCenterLevel: 5 };
    const plainProceeds = applySaleProceeds(plain, 10);
    const towerProceeds = applySaleProceeds(tower, 10);
    expect(plainProceeds.gross).toBe(10);
    expect(towerProceeds.gross).toBe(15);
    expect(tower.coins - plain.coins).toBe(5);
  });
});

describe('sale proceeds and loan garnish', () => {
  it('passes a loan-free sale through at 100%', () => {
    const state = createInitialState();
    const startCoins = state.coins;
    const proceeds = applySaleProceeds(state, 21);
    expect(proceeds).toMatchObject({ gross: 21, wallet: 21, garnish: 0 });
    expect(proceeds.milestones).toEqual([]);
    expect(state.coins).toBeCloseTo(startCoins + 21, 5);
    expect(state.stats.coinsEarned).toBe(21);
  });

  it('garnishes 15% of a sale for the small loan and keeps the rest', () => {
    const state = createInitialState();
    state.loans = [
      { id: 'small', remaining: 1_000, paid: 0, milestonesReached: 0 },
    ];
    const startCoins = state.coins;
    const proceeds = applySaleProceeds(state, 20);
    expect(proceeds.gross).toBe(20);
    expect(proceeds.garnish).toBe(3);
    expect(proceeds.wallet).toBe(17);
    expect(state.loans[0]?.remaining).toBe(997);
    expect(state.coins).toBeCloseTo(startCoins + 17, 5);
  });

  it('never garnishes more than the loan still owes', () => {
    const state = createInitialState();
    state.loans = [
      { id: 'small', remaining: 2, paid: 998, milestonesReached: 3 },
    ];
    const proceeds = applySaleProceeds(state, 100);
    expect(proceeds.garnish).toBe(2);
    expect(proceeds.wallet).toBe(98);
    expect(state.loans[0]?.remaining).toBe(0);
  });

  it('clears the negative streak once a sale brings the wallet back to zero', () => {
    const state = createInitialState();
    state.coins = -5;
    state.accounting = {
      ...state.accounting,
      negativeStreak: 2,
      payrollUnpaid: true,
    };
    applySaleProceeds(state, 9);
    expect(state.coins).toBe(4);
    expect(state.accounting.negativeStreak).toBe(0);
    expect(state.accounting.payrollUnpaid).toBe(false);
  });
});

describe('purchase banking on new station ids', () => {
  const PAD_ID = 'upgrade-trash';

  function standOnPad(state = createInitialState(), coins = 40) {
    const pad = getPurchaseStations(state).find((s) => s.id === PAD_ID);
    if (!pad) {
      throw new Error(`missing station ${PAD_ID}`);
    }
    return place({ ...state, coins }, pad);
  }

  it('banks at the flat $12/s base rate with the documented ramp', () => {
    const standing = standOnPad();
    const afterDwell = stepMany(standing, PURCHASE_DWELL_SECONDS - 0.1);
    expect(afterDwell.purchaseBanks[PAD_ID]).toBeUndefined();
    expect(afterDwell.coins).toBe(40);

    // One active second after the dwell: 12 * (1 + 0.25 * 0.5) ≈ 13.5 banked.
    const banker = stepMany(standing, PURCHASE_DWELL_SECONDS + 1);
    const banked = banker.purchaseBanks[PAD_ID] ?? 0;
    expect(banked).toBeGreaterThan(12);
    expect(banked).toBeLessThan(15);
    expect(banker.coins + banked).toBeCloseTo(40, 1);
  });

  it('keeps the same rate when the other upgrade tracks are maxed', () => {
    // Trash stays at level 1 so its own pad is still purchasable.
    const maxed = fullyUpgradedState({ trash: 1 });
    const base = stepMany(standOnPad(), PURCHASE_DWELL_SECONDS + 1);
    const upgraded = stepMany(standOnPad(maxed), PURCHASE_DWELL_SECONDS + 1);
    expect(upgraded.purchaseBanks[PAD_ID]).toBeCloseTo(
      base.purchaseBanks[PAD_ID] ?? 0,
      1,
    );
  });

  it('refunds banked cash keyed by the new station id', () => {
    const banker = stepMany(standOnPad(), PURCHASE_DWELL_SECONDS + 1);
    const banked = banker.purchaseBanks[PAD_ID] ?? 0;
    expect(banked).toBeGreaterThan(0);
    expect(getStationBank(banker, PAD_ID)).toBe(banked);

    const { state: refunded, refunded: amount } = refundPurchasePad(
      banker,
      PAD_ID,
    );
    expect(amount).toBeCloseTo(banked, 5);
    expect(refunded.coins).toBeCloseTo(40, 1);
    expect(refunded.purchaseBanks[PAD_ID]).toBeUndefined();
    expect(getStationBank(refunded, PAD_ID)).toBe(0);
    // The original snapshot is untouched (pure copy).
    expect(banker.purchaseBanks[PAD_ID]).toBe(banked);
  });
});
