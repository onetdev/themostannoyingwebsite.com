import {
  clampToFarmBounds,
  getAutomationRequirementProgress,
  getCoopEggCapacity,
  getCoopLayInterval,
  getCoopPlotCost,
  getDerivedStats,
  getHenCapacity,
  getPurchaseBankRampMultiplier,
  getUpgradeCost,
} from './config';
import { createInitialState } from './simulation';

describe('egg tower config', () => {
  it('increases upgrade costs with level', () => {
    expect(getUpgradeCost('worker', 2)).toBeGreaterThan(
      getUpgradeCost('worker', 1),
    );
    expect(getUpgradeCost('market', 2)).toBeGreaterThan(
      getUpgradeCost('market', 1),
    );
  });

  it('prices coop plots along the blueprint ladder', () => {
    expect(getCoopPlotCost(0)).toBe(0);
    expect(getCoopPlotCost(1)).toBe(200);
    expect(getCoopPlotCost(2)).toBe(600);
    expect(getCoopPlotCost(3)).toBe(1_500);
    expect(getCoopPlotCost(4)).toBeNull();
    expect(createInitialState().coops).toHaveLength(4);
  });

  it('derives stronger stats from upgrade levels', () => {
    const base = getDerivedStats({
      worker: 1,
      market: 1,
      kitchen: 1,
      queue: 1,
    });
    const upgraded = getDerivedStats({
      worker: 3,
      market: 3,
      kitchen: 3,
      queue: 3,
    });

    expect(upgraded.capacity).toBeGreaterThan(base.capacity);
    expect(upgraded.moveSpeed).toBeGreaterThan(base.moveSpeed);
    expect(upgraded.employeeCapacity).toBeGreaterThan(base.employeeCapacity);
    expect(upgraded.employeeSpeed).toBeGreaterThan(base.employeeSpeed);
    expect(getCoopLayInterval()).toBeCloseTo(3.2, 2);
    expect(getCoopEggCapacity(3)).toBeGreaterThan(getCoopEggCapacity(1));
    expect(getHenCapacity(3)).toBeGreaterThan(getHenCapacity(1));
    expect(upgraded.rawPrice).toBeGreaterThan(base.rawPrice);
    expect(upgraded.cookedPrice).toBeGreaterThan(base.cookedPrice);
    expect(upgraded.customerDemand).toBeGreaterThan(base.customerDemand);
    expect(upgraded.customerPatience).toBeGreaterThan(base.customerPatience);
    expect(upgraded.customerSpawnMax).toBeLessThan(base.customerSpawnMax);
    expect(upgraded.queueCapacity).toBeGreaterThan(base.queueCapacity);
    expect(upgraded.queueStandCapacity).toBeGreaterThan(
      base.queueStandCapacity,
    );
    expect(upgraded.starChance).toBeGreaterThan(base.starChance);
    expect(upgraded.cookDuration).toBeLessThan(base.cookDuration);
    expect(upgraded.cookBatch).toBeGreaterThan(base.cookBatch);
    expect(upgraded.kitchenRawCapacity).toBeGreaterThan(
      base.kitchenRawCapacity,
    );
  });

  it('prices the loan milestones against the lowered principal', () => {
    expect(createInitialState().loan.remaining).toBe(3_000);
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
      x: 11,
      z: -10.4,
    });
    expect(clampToFarmBounds({ x: 0, z: 0 })).toEqual({ x: 0, z: 0 });
  });
});
