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

  it('clamps large deltas so momentum cannot jump the zoom', () => {
    expect(wheelZoomFactor(10000)).toBe(wheelZoomFactor(240));
    expect(wheelZoomFactor(-10000)).toBe(wheelZoomFactor(-240));
  });

  it('normalises line and page delta modes to pixels', () => {
    expect(wheelZoomFactor(3, 1)).toBe(wheelZoomFactor(3 * 16, 0));
    expect(wheelZoomFactor(1, 2)).toBe(wheelZoomFactor(400, 0));
  });
});
