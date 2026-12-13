import { getPainLevelClamp } from './pain-level';

describe('getPainLevelClamp', () => {
  it.each([
    [0, 0],
    [9.9, 0],
    [10, 10],
    [19, 10],
    [35, 30],
    [50, 50],
    [89, 80],
    [90, 90],
    [100, 100],
    [101, 100],
  ])('maps %s%% to the %s clamp', (percentage, expected) => {
    expect(getPainLevelClamp(percentage)).toBe(expected);
  });
});
