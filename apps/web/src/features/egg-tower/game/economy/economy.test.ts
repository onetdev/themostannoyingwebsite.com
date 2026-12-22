import { createInitialState } from '../sim/create-state';
import {
  applySaleProceeds,
  DATA_CENTER_PRICE_MULTIPLIER_PER_LEVEL,
  getDataCenterPriceMultiplier,
} from './economy';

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
