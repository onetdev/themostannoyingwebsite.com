import { createInitialState } from '#/game/sim/simulation';
import {
  BAKERY_COST,
  BARN_PLOT_COST,
  COLD_CELLAR_COST,
  COW_PRICE,
  clampToFarmBounds,
  DOG_HOUSE_COST,
  DUCK_COST,
  FISH_COST,
  getAutomationRequirementProgress,
  getCoopEggCapacity,
  getCoopLayInterval,
  getDairyCost,
  getDerivedStats,
  getHenCapacity,
  getPurchaseBankRampMultiplier,
  getSiloCost,
  getStorageTierCost,
  getTrashCapacity,
  getUpgradeCost,
  LAY_INTERVAL_SECONDS,
  LOAN_OFFER_ORDER,
  LOAN_OFFERS,
  PIER_COST,
  REQUEST_TRUCK_COST,
  SCYTHE_COST,
  WELL_COST,
} from '.';

describe('egg tower config', () => {
  it('uses the new L00 upgrade tracks with L00 pricing', () => {
    expect(getUpgradeCost('kitchen', 1)).toBe(55);
    expect(getUpgradeCost('kitchen', 2)).toBe(Math.round(55 * 1.9));
    expect(getUpgradeCost('coldCellar', 1)).toBe(70);
    expect(getUpgradeCost('coop', 1)).toBe(40);
    expect(getUpgradeCost('coop', 2)).toBe(72);
    expect(getUpgradeCost('silo', 1)).toBe(27);
    expect(getUpgradeCost('silo', 2)).toBe(65);
    expect(getUpgradeCost('harvester', 1)).toBe(320);
    expect(getUpgradeCost('harvester', 2)).toBe(Math.round(320 * 1.7));
    expect(getUpgradeCost('trash', 1)).toBe(65);
    expect(getUpgradeCost('trash', 2)).toBe(117);
  });

  it('has a single locked coop until the chicken area is bought', () => {
    const fresh = createInitialState();
    expect(fresh.coops).toHaveLength(1);
    expect(fresh.coops[0]?.unlocked).toBe(false);
    expect(fresh.buildings.chickenArea).toBe(false);
    expect(getCoopEggCapacity(1)).toBe(6);
    expect(getCoopEggCapacity(2)).toBe(12);
    expect(getCoopEggCapacity(3)).toBe(18);
    expect(getHenCapacity(1)).toBe(4);
    expect(getHenCapacity(2)).toBe(8);
    expect(getHenCapacity(3)).toBe(12);
  });

  it('keeps base-only sale prices and flat bank/employee stats', () => {
    const base = getDerivedStats(createInitialState().upgrades);
    const upgraded = getDerivedStats({
      ...createInitialState().upgrades,
      kitchen: 3,
      coldCellar: 3,
      coop: 3,
      silo: 3,
      harvester: 3,
      trash: 3,
    });

    // Worker capacity, speed and employee stats are fixed at base values.
    expect(base.capacity).toBe(8);
    expect(upgraded.capacity).toBe(base.capacity);
    expect(upgraded.moveSpeed).toBe(base.moveSpeed);
    expect(upgraded.employeeCapacity).toBe(4);
    expect(upgraded.employeeSpeed).toBe(3.4);
    expect(upgraded.purchaseBankRate).toBe(12);

    // Base-only prices with no market/kitchen/worker multipliers.
    expect(upgraded.rawPrice).toBe(3);
    expect(upgraded.cookedPrice).toBe(7);
    expect(upgraded.breadPrice).toBe(14);
    expect(upgraded.milkPrice).toBe(6);
    expect(upgraded.cheesePrice).toBe(18);
    expect(upgraded.butterPrice).toBe(11);
    expect(upgraded.rawPrice).toBe(base.rawPrice);
    expect(upgraded.cookedPrice).toBe(base.cookedPrice);
    expect(upgraded.customerDemand).toBe(base.customerDemand);
    expect(getCoopLayInterval()).toBe(90);

    // Queue tuning is fixed at base values regardless of upgrades.
    expect(base.customerPatience).toBe(24);
    expect(base.customerSpawnMin).toBe(2);
    expect(base.customerSpawnMax).toBe(3.6);
    expect(base.queueCapacity).toBe(3);
    expect(base.queueStandCapacity).toBe(6);
    expect(base.starChance).toBe(0.18);
    expect(upgraded.customerPatience).toBe(base.customerPatience);
    expect(upgraded.customerSpawnMin).toBe(base.customerSpawnMin);
    expect(upgraded.customerSpawnMax).toBe(base.customerSpawnMax);
    expect(upgraded.queueCapacity).toBe(base.queueCapacity);
    expect(upgraded.queueStandCapacity).toBe(base.queueStandCapacity);
    expect(upgraded.starChance).toBe(base.starChance);
    expect(base.marketingStarChanceBonus).toBeCloseTo(0.12, 5);
    expect(base.marketingOrderBonus).toBe(2);

    // Kitchen speed/capacity scales by the kitchen track only.
    expect(upgraded.cookDuration).toBeLessThan(base.cookDuration);
    expect(upgraded.cookBatch).toBeGreaterThan(base.cookBatch);
    expect(upgraded.kitchenRawCapacity).toBeGreaterThan(
      base.kitchenRawCapacity,
    );
    expect(upgraded.millDuration).toBeLessThan(base.millDuration);
    expect(upgraded.bakeDuration).toBeLessThan(base.bakeDuration);
    expect(upgraded.cheeseChurnDuration).toBeLessThan(base.cheeseChurnDuration);
    expect(upgraded.butterChurnDuration).toBeLessThan(base.butterChurnDuration);

    // Cold cellar slows rot; trashed capacity follows the trash track.
    expect(upgraded.rotMultiplier).toBeLessThan(base.rotMultiplier);
    expect(getTrashCapacity(1)).toBe(5);
    expect(getTrashCapacity(2)).toBe(10);
    expect(getTrashCapacity(3)).toBe(15);
    expect(upgraded.trashCapacity).toBe(15);
  });

  it('prices the L00 buildings, pads and storage tiers', () => {
    expect(getSiloCost(1)).toBe(27);
    expect(getSiloCost(2)).toBe(65);
    expect(getSiloCost(3)).toBe(65);
    expect(getDairyCost(0)).toBe(240);
    expect(BAKERY_COST).toBe(180);
    expect(COLD_CELLAR_COST).toBe(70);
    expect(SCYTHE_COST).toBe(10);
    expect(BARN_PLOT_COST).toBe(25);
    expect(WELL_COST).toBe(60);
    expect(DOG_HOUSE_COST).toBe(80);
    expect(PIER_COST).toBe(90);
    expect(DUCK_COST).toBe(60);
    expect(FISH_COST).toBe(70);
    expect(COW_PRICE).toBe(60);
    expect(REQUEST_TRUCK_COST).toBe(50);
    expect(getStorageTierCost(1)).toBe(35);
    expect(getStorageTierCost(2)).toBe(63);
    expect(LAY_INTERVAL_SECONDS).toBe(90);
  });

  it('starts debt-free and offers three stackable loans', () => {
    expect(createInitialState().loans).toEqual([]);
    expect(LOAN_OFFER_ORDER).toEqual(['small', 'medium', 'large']);
    expect(LOAN_OFFERS.small.principal).toBe(1_000);
    expect(LOAN_OFFERS.medium.principal).toBe(3_000);
    expect(LOAN_OFFERS.large.principal).toBe(7_000);
  });

  it('reports automation progress against the right stat', () => {
    const state = createInitialState();
    expect(
      getAutomationRequirementProgress(state.stats, 'autoCollector'),
    ).toEqual({
      current: 0,
      target: 8,
      met: false,
    });

    const progressed = {
      ...state.stats,
      eggsCooked: 6,
      wheatHarvested: 12,
    };
    expect(getAutomationRequirementProgress(progressed, 'autoCook').met).toBe(
      true,
    );
    expect(getAutomationRequirementProgress(progressed, 'feeder')).toEqual({
      current: 12,
      target: 12,
      met: true,
    });
    // Cat has no requirement and is always purchasable.
    expect(getAutomationRequirementProgress(state.stats, 'cat')).toEqual({
      current: 0,
      target: 0,
      met: true,
    });
  });

  it('ramps the purchase bank multiplier slowly and caps it', () => {
    expect(getPurchaseBankRampMultiplier(0)).toBe(1);
    expect(getPurchaseBankRampMultiplier(2)).toBeCloseTo(1.5, 2);
    expect(getPurchaseBankRampMultiplier(4)).toBeCloseTo(2, 2);
    expect(getPurchaseBankRampMultiplier(10)).toBe(2.5);
    expect(getPurchaseBankRampMultiplier(-5)).toBe(1);
  });

  it('clamps points to the farm bounds', () => {
    expect(clampToFarmBounds({ x: 100, z: -100 })).toEqual({
      x: 14,
      z: -10,
    });
    expect(clampToFarmBounds({ x: 0, z: 0 })).toEqual({ x: 0, z: 0 });
  });
});
