import {
  COW_PRICE,
  HALF_DAY_SECONDS,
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

function withCattleArea(state: GameState): GameState {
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

  it('offers the feeder and cat automation pads with L00 prices and requirements', () => {
    const state = createInitialState();
    const feeder = findStation(state, 'automation-feeder');
    expect(feeder).toMatchObject({ cost: 160, locked: true });
    const cat = findStation(state, 'automation-cat');
    expect(cat).toMatchObject({ cost: 50, locked: false });
    expect(findStation(state, 'automation-harvester')).toBeUndefined();

    const qualified: GameState = {
      ...state,
      stats: { ...state.stats, wheatHarvested: 12 },
    };
    expect(findStation(qualified, 'automation-feeder')?.locked).toBe(false);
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
      buildings: { ...state.buildings, barnBuilt: true },
    };
    expect(findStation(withBarn, 'automation-autoCollector')).toBeDefined();
    expect(findStation(withBarn, 'automation-autoCook')).toBeDefined();
  });

  it('offers the barn-gated upgrade tracks after the barn exists', () => {
    const state = createInitialState();
    expect(findStation(state, 'upgrade-kitchen')).toBeUndefined();
    expect(findStation(state, 'upgrade-silo')).toBeDefined();
    expect(findStation(state, 'upgrade-trash')).toBeDefined();
    // The harvester needs wheatHarvested >= 12, so it is hidden while unmet.
    expect(findStation(state, 'upgrade-harvester')).toBeUndefined();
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
      buildings: { ...state.buildings, barnBuilt: true },
    };
    expect(findStation(withBarn, 'upgrade-kitchen')).toBeDefined();
    expect(findStation(withBarn, 'upgrade-coldCellar')).toBeUndefined();
    expect(findStation(withBarn, 'upgrade-coop')).toBeUndefined();
    const withCoop: GameState = {
      ...state,
      buildings: { ...state.buildings, chickenArea: true },
    };
    expect(findStation(withCoop, 'upgrade-coop')).toBeDefined();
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

  it('offers the cow pad only when the cattle area is built and below capacity', () => {
    const state = createInitialState();
    expect(findStation(state, 'cow')).toBeUndefined();

    const cattle = withCattleArea(state);
    const pad = findStation(cattle, 'cow');
    expect(pad).toMatchObject({ kind: 'cow', cost: COW_PRICE, locked: false });

    const full: GameState = {
      ...cattle,
      buildings: {
        ...cattle.buildings,
        dairy: { ...cattle.buildings.dairy, cows: MAX_COWS },
      },
    };
    expect(findStation(full, 'cow')).toBeUndefined();
  });

  it('buys cows up to the cattle-area capacity', () => {
    const state = withCattleArea(createInitialState());
    const pad = findStation(state, 'cow');
    if (!pad) throw new Error('expected the cow pad');
    // Exactly enough cash for one cow: the bank resets after the purchase.
    let next = stepMany(
      place({ ...state, coins: COW_PRICE }, pad),
      PURCHASE_DWELL_SECONDS + 4,
    );
    expect(next.buildings.dairy.cows).toBe(1);
    expect(next.purchaseBanks.cow).toBeUndefined();
    let guard = 0;
    while (next.buildings.dairy.cows < MAX_COWS && guard < MAX_COWS) {
      // Step off the pad between purchases so the dwell starts fresh.
      next = buyStation(
        {
          ...next,
          worker: { ...next.worker, x: pad.x + 5, z: pad.z + 5 },
          purchaseDwell: null,
        },
        'cow',
      );
      guard += 1;
    }
    expect(next.buildings.dairy.cows).toBe(MAX_COWS);
    expect(findStation(next, 'cow')).toBeUndefined();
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
    expect(withWell.buildings.wellBuilt).toBe(true);
    expect(findStation(withWell, 'well-irrigation')).toBeUndefined();

    const withDog = buyStation(state, 'dog-house');
    expect(withDog.buildings.dogHouseBuilt).toBe(true);
    expect(findStation(withDog, 'dog-house')).toBeUndefined();

    const withPier = buyStation(state, 'pier');
    expect(withPier.buildings.pierBuilt).toBe(true);
    expect(findStation(withPier, 'pier')).toBeUndefined();
  });

  it('adds the pond duck and fish stock stations as one-time purchases', () => {
    const state = createInitialState();
    expect(findStation(state, 'duck')).toMatchObject({
      kind: 'duck',
      cost: 60,
    });
    expect(findStation(state, 'fish')).toMatchObject({
      kind: 'fish',
      cost: 70,
    });

    const withDuck = buyStation(state, 'duck');
    expect(withDuck.buildings.pondDuck).toBe(true);
    expect(findStation(withDuck, 'duck')).toBeUndefined();

    const withFish = buyStation(state, 'fish');
    expect(withFish.buildings.pondFish).toBe(true);
    expect(findStation(withFish, 'fish')).toBeUndefined();
  });

  it('offers the request-truck pad with a half-day cooldown', () => {
    const state = createInitialState();
    const pad = findStation(state, 'request-truck');
    expect(pad).toMatchObject({ kind: 'request-truck', cost: 50 });

    const bought = buyStation(state, 'request-truck');
    expect(bought.requestTruckCooldown).toBeGreaterThan(0);
    expect(bought.requestTruckCooldown).toBeLessThanOrEqual(HALF_DAY_SECONDS);
    expect(findStation(bought, 'request-truck')).toBeUndefined();

    const ready: GameState = { ...bought, requestTruckCooldown: 0 };
    expect(findStation(ready, 'request-truck')).toBeDefined();
  });

  it('sells storage pads only after their building and in tier order', () => {
    const state = createInitialState();
    expect(findStation(state, 'egg-storage-1')).toBeUndefined();
    expect(findStation(state, 'bread-storage-1')).toBeUndefined();
    expect(findStation(state, 'milk-storage-1')).toBeUndefined();

    const coop = buyStation(state, 'chicken-area');
    expect(findStation(coop, 'egg-storage-1')).toMatchObject({ cost: 35 });
    expect(findStation(coop, 'egg-storage-2')).toBeUndefined();
    const eggStorage1 = buyStation(coop, 'egg-storage-1');
    expect(eggStorage1.buildings.eggStorage1).toBe(true);
    expect(findStation(eggStorage1, 'egg-storage-2')).toMatchObject({
      cost: 63,
    });

    const barn = buyStation(state, 'barn-plot');
    const bakery = buyStation(barn, 'bakery');
    expect(findStation(bakery, 'bread-storage-1')).toMatchObject({ cost: 35 });
    expect(findStation(bakery, 'bread-storage-2')).toBeUndefined();
    const breadStorage1 = buyStation(bakery, 'bread-storage-1');
    expect(breadStorage1.buildings.breadStorage1).toBe(true);
    expect(findStation(breadStorage1, 'bread-storage-2')).toMatchObject({
      cost: 63,
    });

    const cattle = withCattleArea(barn);
    expect(findStation(cattle, 'milk-storage-1')).toMatchObject({ cost: 35 });
    expect(findStation(cattle, 'milk-storage-2')).toBeUndefined();
  });

  it('offers the data-center story pad after block 1', () => {
    const state = createInitialState();
    expect(findStation(state, 'datacenter-story')).toBeUndefined();
    const built: GameState = { ...state, dataCenterLevel: 1 };
    expect(findStation(built, 'datacenter-story')).toBeDefined();
    expect(
      findStation({ ...built, dataCenterLevel: 5 }, 'datacenter-story'),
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
      purchaseBanks: { 'upgrade-trash': 20 },
      purchaseDwell: { stationId: 'upgrade-trash', elapsed: 1.2 },
    };
    expect(getStationBank(partial, 'upgrade-trash')).toBe(20);

    const { state: refunded, refunded: amount } = refundPurchasePad(
      partial,
      'upgrade-trash',
    );
    expect(amount).toBe(20);
    expect(refunded.coins).toBe(30);
    expect(refunded.purchaseBanks['upgrade-trash']).toBeUndefined();
    expect(refunded.purchaseDwell).toBeNull();
    expect(getStationBank(refunded, 'upgrade-trash')).toBe(0);
    // The original state is untouched (pure copy).
    expect(partial.coins).toBe(10);
    expect(partial.purchaseBanks['upgrade-trash']).toBe(20);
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
