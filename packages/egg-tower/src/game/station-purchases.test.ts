import { buildingsConfig, clockConfig, economyConfig } from '#/config';
import { LAMP_POSTS } from '#/game/progression';
import { hasActiveLoan, takeLoan } from './economy';
import { createInitialState } from './sim/create-state';
import { getStationBank, refundPurchasePad } from './station-purchases';
import { getPurchaseStations } from './stations/index';
import { buyStation } from './test-helpers';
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

function withCattleArea(state: GameState): GameState {
  return {
    ...state,
    purchases: { ...state.purchases, 'cattle-area': 1 },
    buildings: {
      ...state.buildings,
      dairy: { ...state.buildings.dairy, cows: 0 },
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
      purchases: { ...indebted.purchases, barn: 1 },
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
  it('offers the chicken area first, then add-hen/coop/storage pads after purchase, with no removed pads', () => {
    const state = createInitialState();
    const ids = getPurchaseStations(state).map((station) => station.id);
    expect(ids).not.toContain('upgrade-worker');
    expect(ids).not.toContain('upgrade-market');
    expect(ids).not.toContain('upgrade-bakery');
    expect(ids).not.toContain('upgrade-dairy');
    expect(ids).not.toContain('upgrade-irrigation');
    expect(ids).not.toContain('upgrade-guardDog');
    expect(ids).not.toContain('coop-0-hen');
    expect(ids).not.toContain('coop-0-quota');
    expect(ids).not.toContain('coop-0-storage');
    expect(ids).not.toContain('dairy-cow');
    expect(ids).toContain('chicken-area');

    const built = buyStation(state, 'chicken-area');
    const builtIds = getPurchaseStations(built).map((station) => station.id);
    expect(builtIds).not.toContain('chicken-area');
    expect(builtIds).toContain('add-hen');
    expect(builtIds).toContain('upgrade-coop');
    expect(builtIds).toContain('egg-storage-1');
    expect(builtIds).not.toContain('egg-storage-2');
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
      purchases: { ...state.purchases, barn: 1 },
    };
    expect(findStation(withBarn, 'automation-autoCollector')).toBeDefined();
    expect(findStation(withBarn, 'automation-autoCook')).toBeDefined();
  });

  it('shows gated upgrade pads locked until their building exists', () => {
    const state = createInitialState();
    // Locked pads stay on the map with `locked: true` so their spot is visible.
    expect(findStation(state, 'upgrade-kitchen')).toMatchObject({
      locked: true,
    });
    expect(findStation(state, 'upgrade-silo')).toBeDefined();
    expect(findStation(state, 'upgrade-trash')).toBeDefined();
    // The harvester needs wheatHarvested >= 12.
    expect(findStation(state, 'upgrade-harvester')).toMatchObject({
      locked: true,
    });
    const harvested: GameState = {
      ...state,
      stats: { ...state.stats, wheatHarvested: 12 },
    };
    expect(findStation(harvested, 'upgrade-harvester')).toMatchObject({
      kind: 'upgrade',
      locked: false,
    });

    const withBarn: GameState = {
      ...state,
      purchases: { ...state.purchases, barn: 1 },
    };
    expect(findStation(withBarn, 'upgrade-kitchen')).toMatchObject({
      locked: false,
    });
    // The cold cellar now hangs off the cattle area, so the barn alone is
    // not enough; the cold-cellar pad stays locked until the pasture exists.
    expect(findStation(withBarn, 'cold-cellar')).toMatchObject({
      locked: true,
    });
    const withCattle: GameState = {
      ...withBarn,
      purchases: { ...withBarn.purchases, 'cattle-area': 1 },
    };
    expect(findStation(withCattle, 'cold-cellar')).toMatchObject({
      locked: false,
    });
    expect(findStation(withCattle, 'upgrade-coldCellar')).toBeUndefined();
    // The coop is one track: build on the plot pad, then upgrades on the
    // `upgrade-coop` tile. Until it is built there is no coop upgrade pad.
    expect(findStation(withBarn, 'upgrade-coop')).toBeUndefined();
    expect(findStation(withBarn, 'chicken-area')).toMatchObject({
      locked: false,
    });
    const withCoop: GameState = {
      ...state,
      purchases: { ...state.purchases, barn: 1, 'chicken-area': 1 },
    };
    expect(findStation(withCoop, 'chicken-area')).toBeUndefined();
    expect(findStation(withCoop, 'upgrade-coop')).toMatchObject({
      locked: false,
    });
  });

  it('offers the marketing pad only while no campaign is active', () => {
    const state = createInitialState();
    const pad = findStation(state, 'marketing');
    expect(pad).toMatchObject({
      kind: 'marketing',
      cost: economyConfig.marketing.cost,
      locked: false,
    });

    const active: GameState = {
      ...state,
      marketingRemaining: economyConfig.marketing.durationSeconds - 1,
    };
    expect(findStation(active, 'marketing')).toBeUndefined();

    const expired: GameState = { ...active, marketingRemaining: 0 };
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
      expect(pad).toMatchObject({
        kind: 'lamp',
        cost: buildingsConfig.prices.lamp,
      });
    }

    const bought = buyStation(state, 'lamp-3');
    expect(bought.lamps[3]).toBe(true);
    expect(bought.lamps.filter(Boolean)).toHaveLength(1);
    expect(bought.stats.upgradesBought).toBe(state.stats.upgradesBought + 1);
    expect(bought.purchaseBanks['lamp-3']).toBeUndefined();
    expect(findStation(bought, 'lamp-3')).toBeUndefined();
    expect(findStation(bought, 'lamp-0')).toBeDefined();
  });

  it('offers the cow pad only when the cattle area is built and below capacity', () => {
    const state = createInitialState();
    expect(findStation(state, 'cow')).toBeUndefined();

    const cattle = withCattleArea(state);
    const pad = findStation(cattle, 'cow');
    expect(pad).toMatchObject({
      kind: 'cow',
      cost: buildingsConfig.prices.cow,
      locked: false,
    });

    const full: GameState = {
      ...cattle,
      buildings: {
        ...cattle.buildings,
        dairy: {
          ...cattle.buildings.dairy,
          cows: buildingsConfig.dairy.maxCows,
        },
      },
    };
    expect(findStation(full, 'cow')).toBeUndefined();
  });

  it('adds the well, dog house and pier one-time stations with L00 prices', () => {
    const state = createInitialState();
    expect(findStation(state, 'well-irrigation')).toMatchObject({
      kind: 'well',
      cost: 60,
    });
    expect(findStation(state, 'dog-house')).toMatchObject({
      kind: 'dog-house',
      cost: 80,
    });
    expect(findStation(state, 'pier')).toMatchObject({
      kind: 'pier',
      cost: 90,
    });

    const withWell = buyStation(state, 'well-irrigation');
    expect(withWell.purchases.well).toBe(1);
    expect(findStation(withWell, 'well-irrigation')).toBeUndefined();

    const withDog = buyStation(state, 'dog-house');
    expect(withDog.purchases['dog-house']).toBe(1);
    expect(findStation(withDog, 'dog-house')).toBeUndefined();

    const withPier = buyStation(state, 'pier');
    expect(withPier.purchases.pier).toBe(1);
    expect(findStation(withPier, 'pier')).toBeUndefined();
  });

  it('offers the request-truck pad with a half-day cooldown', () => {
    const state = createInitialState();
    const pad = findStation(state, 'request-truck');
    expect(pad).toMatchObject({ kind: 'request-truck', cost: 50 });

    const bought = buyStation(state, 'request-truck');
    expect(bought.requestTruckCooldown).toBeGreaterThan(0);
    expect(bought.requestTruckCooldown).toBeLessThanOrEqual(
      clockConfig.dayLengthSeconds / 2,
    );
    expect(findStation(bought, 'request-truck')).toBeUndefined();

    const ready: GameState = { ...bought, requestTruckCooldown: 0 };
    expect(findStation(ready, 'request-truck')).toBeDefined();
  });

  it('sells storage tiers as levels of one track, gated on the building', () => {
    const state = createInitialState();
    // Locked until the owning building exists, but still shown on the map.
    expect(findStation(state, 'egg-storage-1')).toMatchObject({
      locked: true,
    });
    expect(findStation(state, 'bread-storage-1')).toMatchObject({
      locked: true,
    });
    expect(findStation(state, 'milk-storage-1')).toMatchObject({
      locked: true,
    });

    const coop = buyStation(state, 'chicken-area');
    // One pad per track: it sells tier 1 at 35, then tier 2 at 63.
    expect(findStation(coop, 'egg-storage-1')).toMatchObject({
      cost: 35,
      locked: false,
    });
    expect(findStation(coop, 'egg-storage-2')).toBeUndefined();
    const eggStorage1 = buyStation(coop, 'egg-storage-1');
    expect(eggStorage1.purchases['egg-storage']).toBe(1);
    // Tier 2 relocates the pad to the tier-2 tile with the next cost.
    expect(findStation(eggStorage1, 'egg-storage-1')).toBeUndefined();
    expect(findStation(eggStorage1, 'egg-storage-2')).toMatchObject({
      cost: 63,
      locked: false,
    });

    const barn = buyStation(state, 'barn-plot');
    const bakery = buyStation(barn, 'bakery');
    expect(findStation(bakery, 'bread-storage-1')).toMatchObject({
      cost: 35,
      locked: false,
    });
    const breadStorage1 = buyStation(bakery, 'bread-storage-1');
    expect(breadStorage1.purchases['bread-storage']).toBe(1);
    expect(findStation(breadStorage1, 'bread-storage-2')).toMatchObject({
      cost: 63,
      locked: false,
    });

    const cattle = withCattleArea(barn);
    expect(findStation(cattle, 'milk-storage-1')).toMatchObject({
      cost: 35,
      locked: false,
    });
  });

  it('offers the data-center story pad after block 1', () => {
    const state = createInitialState();
    expect(findStation(state, 'datacenter-block')).toBeUndefined();
    const built: GameState = {
      ...state,
      purchases: { ...state.purchases, 'data-center': 1 },
    };
    expect(findStation(built, 'datacenter-block')).toBeDefined();
    expect(
      findStation(
        { ...built, purchases: { ...state.purchases, 'data-center': 5 } },
        'datacenter-block',
      ),
    ).toBeUndefined();
  });
});

describe('egg tower purchase pad refunds', () => {
  it('refunds a partially banked pad into the wallet and clears its bank', () => {
    const state = createInitialState();
    const pad = findStation(state, 'upgrade-trash');
    if (!pad) throw new Error('expected the trash upgrade pad');
    const partial: GameState = {
      ...state,
      coins: 10,
      // Banks are keyed by the purchase track, not the pad tile id.
      purchaseBanks: { trash: 20 },
      purchaseDwell: { stationId: 'upgrade-trash', elapsed: 1.2 },
    };
    expect(getStationBank(partial, 'upgrade-trash')).toBe(20);

    const { state: refunded, refunded: amount } = refundPurchasePad(
      partial,
      'upgrade-trash',
    );
    expect(amount).toBe(20);
    expect(refunded.coins).toBe(30);
    expect(refunded.purchaseBanks.trash).toBeUndefined();
    expect(refunded.purchaseDwell).toBeNull();
    expect(getStationBank(refunded, 'upgrade-trash')).toBe(0);
    // The original state is untouched (pure copy).
    expect(partial.coins).toBe(10);
    expect(partial.purchaseBanks.trash).toBe(20);
  });

  it('refunds a banked pad even when it is not currently offered', () => {
    const state = createInitialState();
    const active = {
      ...state,
      coins: 0,
      marketingRemaining: economyConfig.marketing.durationSeconds,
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
});
