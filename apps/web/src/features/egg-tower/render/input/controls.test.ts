import { wheelZoomFactor } from './controls';

describe('wheel zoom factor', () => {
  it('zooms out on positive scroll and in on negative scroll', () => {
    expect(wheelZoomFactor(100)).toBeGreaterThan(1);
    expect(wheelZoomFactor(-100)).toBeLessThan(1);
    expect(wheelZoomFactor(0)).toBe(1);
  });

  it('is gentle: a 100px notch changes zoom by roughly 6%', () => {
    expect(wheelZoomFactor(100)).toBeCloseTo(Math.exp(0.06), 5);
    expect(wheelZoomFactor(100) - 1).toBeLessThan(0.07);
  });
});
