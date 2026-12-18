import {
  clampToFarmBounds,
  getAutomationRequirementProgress,
  getCoopPlotCost,
  getDerivedStats,
  getUpgradeCost,
} from './config';
import { createInitialState } from './simulation';

describe('egg tower config', () => {
  it('increases upgrade costs with level', () => {
    expect(getUpgradeCost('coop', 1)).toBeLessThan(getUpgradeCost('coop', 2));
    expect(getUpgradeCost('worker', 2)).toBeGreaterThan(
      getUpgradeCost('worker', 1),
    );
  });

  it('prices coop plots along the blueprint ladder', () => {
    expect(getCoopPlotCost(0)).toBe(0);
    expect(getCoopPlotCost(1)).toBe(250);
    expect(getCoopPlotCost(2)).toBe(750);
    expect(getCoopPlotCost(3)).toBe(2_000);
    expect(getCoopPlotCost(4)).toBe(5_000);
    expect(getCoopPlotCost(5)).toBeNull();
  });

  it('derives stronger stats from upgrade levels', () => {
    const base = getDerivedStats({
      coop: 1,
      worker: 1,
      market: 1,
      kitchen: 1,
      queue: 1,
    });
    const upgraded = getDerivedStats({
      coop: 3,
      worker: 3,
      market: 3,
      kitchen: 3,
      queue: 3,
    });

    expect(upgraded.capacity).toBeGreaterThan(base.capacity);
    expect(upgraded.moveSpeed).toBeGreaterThan(base.moveSpeed);
    expect(upgraded.coopLayInterval).toBeLessThan(base.coopLayInterval);
    expect(upgraded.coopCapacity).toBeGreaterThan(base.coopCapacity);
    expect(upgraded.henCapacity).toBeGreaterThan(base.henCapacity);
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
  });

  it('reports automation progress against the right stat', () => {
    const state = createInitialState();
    expect(
      getAutomationRequirementProgress(state.stats, 'autoCollector'),
    ).toEqual({
      current: 0,
      target: 12,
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

  it('clamps points to the farm bounds', () => {
    expect(clampToFarmBounds({ x: 100, z: -100 })).toEqual({
      x: 11,
      z: -6.4,
    });
    expect(clampToFarmBounds({ x: 0, z: 0 })).toEqual({ x: 0, z: 0 });
  });
});
