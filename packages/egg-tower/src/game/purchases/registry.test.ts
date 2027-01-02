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
  it('starts the silo, trash and kitchen tracks at their base level', () => {
    const purchases = createDefaultPurchases();
    expect(purchases.silo).toBe(1);
    expect(purchases.trash).toBe(1);
    expect(purchases.kitchen).toBe(1);
    for (const id of PURCHASE_ORDER) {
      if (id === 'silo' || id === 'trash' || id === 'kitchen') continue;
      expect(purchases[id]).toBe(0);
    }
  });

  it('prices every purchasable level and returns null when maxed', () => {
    for (const id of PURCHASE_ORDER) {
      const max = getPurchaseMaxLevel(id);
      const initial = createDefaultPurchases()[id];
      for (let level = initial; level < max; level += 1) {
        expect(getPurchaseCost(id, level)).toBeGreaterThan(0);
      }
      expect(getPurchaseCost(id, max)).toBeNull();
    }
  });

  it('gates children on their parent build', () => {
    const fresh = createInitialState();
    expect(isPurchaseUnlocked(fresh, 'cold-cellar')).toBe(false);
    expect(isPurchaseUnlocked(fresh, 'bakery')).toBe(false);
    const withBarn = stateWith({ barn: 1 });
    expect(isPurchaseUnlocked(withBarn, 'kitchen')).toBe(true);
    expect(isPurchaseUnlocked(withBarn, 'bakery')).toBe(true);
    // The cold cellar now hangs off the cattle area.
    expect(isPurchaseUnlocked(withBarn, 'cold-cellar')).toBe(false);
    expect(
      isPurchaseUnlocked(
        stateWith({ barn: 1, 'cattle-area': 1 }),
        'cold-cellar',
      ),
    ).toBe(true);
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
      purchases: { ...grown.purchases, barn: 1 },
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
    // Pre-built tracks cannot be dropped below their starting level.
    expect(read.silo).toBe(1);
    expect(read.kitchen).toBe(1);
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
