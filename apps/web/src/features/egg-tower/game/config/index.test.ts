import { createInitialState } from '../sim/simulation';
import {
  BAKERY_COST,
  BARN_PLOT_COST,
  clampToFarmBounds,
  getAutomationRequirementProgress,
  getCoopEggCapacity,
  getCoopLayInterval,
  getCoopPlotCost,
  getDairyCost,
  getDerivedStats,
  getHenCapacity,
  getPurchaseBankRampMultiplier,
  getSiloCost,
  getUpgradeCost,
  LAY_INTERVAL_SECONDS,
  LOAN_OFFER_ORDER,
  LOAN_OFFERS,
  SCYTHE_COST,
} from '.';

describe('egg tower config', () => {
  it('increases upgrade costs with level', () => {
    expect(getUpgradeCost('worker', 2)).toBeGreaterThan(
      getUpgradeCost('worker', 1),
    );
    expect(getUpgradeCost('market', 2)).toBeGreaterThan(
      getUpgradeCost('market', 1),
    );
  });

  it('has a single starting coop with fixed ladder limits', () => {
    expect(getCoopPlotCost(0)).toBe(0);
    expect(getCoopPlotCost(1)).toBeNull();
    expect(getCoopPlotCost(2)).toBeNull();
    expect(createInitialState().coops).toHaveLength(1);
    expect(getCoopEggCapacity(1)).toBe(6);
    expect(getCoopEggCapacity(2)).toBe(12);
    expect(getCoopEggCapacity(3)).toBe(18);
    expect(getHenCapacity(1)).toBe(4);
    expect(getHenCapacity(2)).toBe(8);
    expect(getHenCapacity(3)).toBe(12);
  });

  it('derives stronger stats from upgrade levels', () => {
    const base = getDerivedStats({
      worker: 1,
      market: 1,
      kitchen: 1,
      coldCellar: 1,
      irrigation: 1,
      guardDog: 1,
      bakery: 1,
      dairy: 1,
    });
    const upgraded = getDerivedStats({
      worker: 3,
      market: 3,
      kitchen: 3,
      coldCellar: 3,
      irrigation: 3,
      guardDog: 3,
      bakery: 3,
      dairy: 3,
    });

    expect(upgraded.capacity).toBeGreaterThan(base.capacity);
    expect(upgraded.moveSpeed).toBeGreaterThan(base.moveSpeed);
    expect(upgraded.employeeCapacity).toBeGreaterThan(base.employeeCapacity);
    expect(upgraded.employeeSpeed).toBeGreaterThan(base.employeeSpeed);
    expect(getCoopLayInterval()).toBe(90);
    expect(upgraded.rawPrice).toBeGreaterThan(base.rawPrice);
    expect(upgraded.cookedPrice).toBeGreaterThan(base.cookedPrice);
    expect(upgraded.customerDemand).toBeGreaterThan(base.customerDemand);
    // Queue tuning is fixed at the base values regardless of upgrades.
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
    expect(upgraded.cookDuration).toBeLessThan(base.cookDuration);
    expect(upgraded.cookBatch).toBeGreaterThan(base.cookBatch);
    expect(upgraded.kitchenRawCapacity).toBeGreaterThan(
      base.kitchenRawCapacity,
    );
    expect(upgraded.millDuration).toBeLessThan(base.millDuration);
    expect(upgraded.bakeDuration).toBeLessThan(base.bakeDuration);
    expect(upgraded.cheeseChurnDuration).toBeLessThan(base.cheeseChurnDuration);
    expect(upgraded.butterChurnDuration).toBeLessThan(base.butterChurnDuration);
    expect(upgraded.breadPrice).toBeGreaterThan(base.breadPrice);
    expect(upgraded.milkPrice).toBeGreaterThan(base.milkPrice);
    expect(upgraded.cheesePrice).toBeGreaterThan(base.cheesePrice);
    expect(upgraded.butterPrice).toBeGreaterThan(base.butterPrice);
  });

  it('prices silo upgrades, bakery and dairy from the v4 balance table', () => {
    expect(getSiloCost(1)).toBe(15);
    expect(getSiloCost(2)).toBe(27);
    expect(getSiloCost(3)).toBe(65);
    expect(getDairyCost(0)).toBe(240);
    expect(BAKERY_COST).toBe(180);
    expect(SCYTHE_COST).toBe(10);
    expect(BARN_PLOT_COST).toBe(25);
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
    };
    expect(getAutomationRequirementProgress(progressed, 'autoCook').met).toBe(
      true,
    );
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
