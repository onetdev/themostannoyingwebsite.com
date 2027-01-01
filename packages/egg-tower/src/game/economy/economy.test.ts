import { economyConfig } from '#/config';
import type { PurchaseLevels } from '#/game';
import { getDerivedStats } from '#/game/derived-stats';
import { createInitialState } from '#/game/sim/create-state';
import { getStationBank, refundPurchasePad } from '#/game/station-purchases';
import { getPurchaseStations } from '#/game/stations/index';
import { place, stepMany } from '#/game/test-helpers';
import type { ProductId } from '#/game/types';
import {
  applySaleProceeds,
  getDataCenterPriceMultiplier,
  getProductSalePrice,
  getPurchaseBankRampMultiplier,
} from './economy';

/** Full upgrade tracks: nothing here may raise a base-only sale price. */
function fullyUpgradedState(overrides: Partial<PurchaseLevels> = {}) {
  return {
    ...createInitialState(),
    purchases: {
      ...createInitialState().purchases,
      kitchen: 3,
      'cold-cellar': 3,
      'chicken-area': 3,
      silo: 3,
      harvester: 1,
      trash: 3,
      ...overrides,
    },
  };
}

describe('product sale prices', () => {
  it('uses the L00 base-only price table', () => {
    const derived = getDerivedStats(createInitialState().purchases);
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
});

describe('purchase bank rate', () => {
  it('stays flat at $12/s for every upgrade level (no worker-level term)', () => {
    const base = getDerivedStats(createInitialState().purchases);
    const upgraded = getDerivedStats(fullyUpgradedState().purchases);
    expect(base.purchaseBankRate).toBe(12);
    expect(upgraded.purchaseBankRate).toBe(12);
  });

  it('applies the documented ramp on top of the flat base rate', () => {
    const rate = getDerivedStats(
      createInitialState().purchases,
    ).purchaseBankRate;
    expect(rate * getPurchaseBankRampMultiplier(0)).toBe(12);
    expect(rate * getPurchaseBankRampMultiplier(2)).toBeCloseTo(18, 5);
    expect(rate * getPurchaseBankRampMultiplier(6)).toBe(30);
    expect(rate * getPurchaseBankRampMultiplier(100)).toBe(30);
  });
});

describe('data center sale multiplier', () => {
  it('adds 10% per level and clamps between 0 and 5 levels', () => {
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
    const tower = {
      ...plain,
      purchases: { ...plain.purchases, 'data-center': 5 },
    };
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
  // Banks are stored under the purchase track id, not the pad tile id.
  const TRACK_ID = 'trash';

  function standOnPad(state = createInitialState(), coins = 40) {
    const pad = getPurchaseStations(state).find((s) => s.id === PAD_ID);
    if (!pad) {
      throw new Error(`missing station ${PAD_ID}`);
    }
    return place({ ...state, coins }, pad);
  }

  it('banks at the flat $12/s base rate with the documented ramp', () => {
    const standing = standOnPad();
    const afterDwell = stepMany(
      standing,
      economyConfig.purchaseBank.dwellSeconds - 0.1,
    );
    expect(afterDwell.purchaseBanks[TRACK_ID]).toBeUndefined();
    expect(afterDwell.coins).toBe(40);

    // One active second after the dwell: 12 * (1 + 0.25 * 0.5) ≈ 13.5 banked.
    const banker = stepMany(
      standing,
      economyConfig.purchaseBank.dwellSeconds + 1,
    );
    const banked = banker.purchaseBanks[TRACK_ID] ?? 0;
    expect(banked).toBeGreaterThan(12);
    expect(banked).toBeLessThan(15);
    expect(banker.coins + banked).toBeCloseTo(40, 1);
  });

  it('refunds banked cash keyed by the new station id', () => {
    const banker = stepMany(
      standOnPad(),
      economyConfig.purchaseBank.dwellSeconds + 1,
    );
    const banked = banker.purchaseBanks[TRACK_ID] ?? 0;
    expect(banked).toBeGreaterThan(0);
    expect(getStationBank(banker, PAD_ID)).toBe(banked);

    const { state: refunded, refunded: amount } = refundPurchasePad(
      banker,
      PAD_ID,
    );
    expect(amount).toBeCloseTo(banked, 5);
    expect(refunded.coins).toBeCloseTo(40, 1);
    expect(refunded.purchaseBanks[TRACK_ID]).toBeUndefined();
    expect(getStationBank(refunded, PAD_ID)).toBe(0);
    // The original snapshot is untouched (pure copy).
    expect(banker.purchaseBanks[TRACK_ID]).toBe(banked);
  });
});
