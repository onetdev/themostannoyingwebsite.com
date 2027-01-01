import { takeLoan } from '#/game/economy';
import { parseSavedState } from '#/game/persistence/parse';
import { readPurchases } from '#/game/persistence/readers/values';
import { createInitialState } from '#/game/sim/create-state';
import {
  createDefaultPurchases,
  getPurchaseCost,
  getPurchaseMaxLevel,
  PURCHASE_ORDER,
  type PurchaseId,
} from './registry';
import { isOwned, isPurchaseUnlocked, purchaseLevel } from './selectors';

function stateWith(
  levels: Partial<Record<PurchaseId, number>>,
): ReturnType<typeof createInitialState> {
  return {
    ...createInitialState(),
    purchases: { ...createDefaultPurchases(), ...levels },
  };
}

describe('purchase registry', () => {
  it('starts the silo and trash pre-built and everything else unowned', () => {
    const purchases = createDefaultPurchases();
    expect(purchases.silo).toBe(1);
    expect(purchases.trash).toBe(1);
    for (const id of PURCHASE_ORDER) {
      if (id === 'silo' || id === 'trash') continue;
      expect(purchases[id]).toBe(0);
    }
  });

  it('gives every track a finite cost for every level below max', () => {
    for (const id of PURCHASE_ORDER) {
      const max = getPurchaseMaxLevel(id);
      for (let level = 0; level < max; level += 1) {
        expect(getPurchaseCost(id, level)).toBeGreaterThan(0);
      }
      expect(getPurchaseCost(id, max)).toBeNull();
    }
  });

  it('gates children on their parent build', () => {
    const fresh = createInitialState();
    expect(isPurchaseUnlocked(fresh, 'kitchen')).toBe(false);
    expect(isPurchaseUnlocked(fresh, 'cold-cellar')).toBe(false);
    expect(isPurchaseUnlocked(fresh, 'bakery')).toBe(false);
    const withBarn = stateWith({ barn: 1 });
    expect(isPurchaseUnlocked(withBarn, 'kitchen')).toBe(true);
    expect(isPurchaseUnlocked(withBarn, 'cold-cellar')).toBe(true);
  });

  it('gates the harvester on harvested wheat and the data center on repaid loans', () => {
    const fresh = createInitialState();
    expect(isPurchaseUnlocked(fresh, 'harvester')).toBe(false);
    expect(isPurchaseUnlocked(fresh, 'data-center')).toBe(false);

    const grown = {
      ...fresh,
      stats: { ...fresh.stats, wheatHarvested: 12 },
    };
    expect(isPurchaseUnlocked(grown, 'harvester')).toBe(true);

    const borrowed = takeLoan(grown, 'small');
    expect(isPurchaseUnlocked(borrowed, 'data-center')).toBe(false);
    const repaid = {
      ...grown,
      loans: [
        { id: 'small' as const, remaining: 0, paid: 1, milestonesReached: 0 },
      ],
    };
    expect(isPurchaseUnlocked(repaid, 'data-center')).toBe(true);
  });

  it('reads purchase levels from a save and clamps edited values', () => {
    const read = readPurchases({
      barn: 5,
      silo: 0,
      kitchen: -2,
      'data-center': 99,
    });
    expect(read.barn).toBe(1);
    // The silo is pre-built, so a save cannot drop it below its initial level.
    expect(read.silo).toBe(1);
    expect(read.kitchen).toBe(0);
    expect(read['data-center']).toBe(5);
    expect(read.bakery).toBe(0);
  });

  it('rejects saves from the previous version', () => {
    const fresh = createInitialState();
    const parsed = parseSavedState({ ...fresh, version: 7 });
    expect(parsed.purchases).toEqual(fresh.purchases);
  });

  it('reads a purchase level from either a state or a levels map', () => {
    const state = stateWith({ barn: 1 });
    expect(purchaseLevel(state, 'barn')).toBe(1);
    expect(purchaseLevel(state.purchases, 'barn')).toBe(1);
    expect(isOwned(state, 'barn')).toBe(true);
    expect(isOwned(state, 'bakery')).toBe(false);
  });
});
