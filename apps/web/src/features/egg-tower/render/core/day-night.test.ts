import {
  DAWN,
  DUSK,
  getDayNightLighting,
  getNightness,
  getSunDirection,
  NOON,
} from './day-night';

describe('day-night lighting', () => {
  it('is dark at midnight and bright at noon', () => {
    const midnight = getDayNightLighting(0);
    const midday = getDayNightLighting(NOON);
    expect(midnight.ambient).toBeLessThan(midday.ambient);
    expect(midnight.skyTop[0]).toBeLessThan(midday.skyTop[0]);
    expect(midnight.skyTop[1]).toBeLessThan(midday.skyTop[1]);
    expect(midday.ambient).toBeCloseTo(0.58, 2);
    expect(midnight.skyTop[0]).toBeLessThan(0.05);
    expect(midnight.skyTop[1]).toBeLessThan(0.06);
  });

  it('tints the night blue and fades the sun + shadows to zero', () => {
    const midnight = getDayNightLighting(0);
    const midday = getDayNightLighting(NOON);
    expect(midnight.skyTop[2]).toBeGreaterThan(midnight.skyTop[0]);
    expect(midnight.skyTop[2]).toBeGreaterThan(midnight.skyTop[1]);
    expect(midnight.sunColor[2]).toBeGreaterThan(midnight.sunColor[0]);
    expect(midnight.sunIntensity).toBe(0);
    expect(midnight.shadowIntensity).toBe(0);
    expect(midday.sunIntensity).toBeGreaterThan(0.9);
    expect(midday.shadowIntensity).toBeGreaterThan(0.9);
    expect(midnight.starStrength).toBe(1);
    expect(midday.starStrength).toBe(0);
    expect(getNightness(midnight)).toBeCloseTo(1, 1);
    expect(getNightness(midday)).toBeCloseTo(0, 1);
  });

  it('keeps getNightness clamped to 0..1', () => {
    expect(getNightness({ ambient: 0 })).toBe(1);
    expect(getNightness({ ambient: -1 })).toBe(1);
    expect(getNightness({ ambient: 1 })).toBe(0);
    expect(getNightness({ ambient: 0.33 })).toBeGreaterThan(0);
    expect(getNightness({ ambient: 0.33 })).toBeLessThan(1);
  });

  it('warms the horizon at dawn and dusk and repeats every cycle', () => {
    const dawn = getDayNightLighting(DAWN);
    const dusk = getDayNightLighting(DUSK);
    expect(dawn.skyHorizon[0]).toBeGreaterThan(dawn.skyHorizon[2]);
    expect(dusk.skyHorizon[0]).toBeGreaterThan(dusk.skyHorizon[2]);
    const a = getDayNightLighting(0.3);
    const b = getDayNightLighting(0.3);
    expect(a).toEqual(b);
  });

  it('locks lighting to midnight or noon when a time override is given', () => {
    const midnight = getDayNightLighting(0, 'midnight');
    const noon = getDayNightLighting(0, 'noon');
    expect(midnight.ambient).toBeLessThan(noon.ambient);
    expect(getNightness(midnight)).toBeCloseTo(1, 1);
    expect(getNightness(noon)).toBeCloseTo(0, 1);
    expect(getDayNightLighting(0.3, 'midnight')).toEqual(midnight);
    expect(getDayNightLighting(0.9, 'noon')).toEqual(noon);
  });

  it('moves the sun east (dawn) to west (dusk), tilting the noon arc', () => {
    const dawn = getSunDirection(DAWN);
    const noon = getSunDirection(NOON);
    const dusk = getSunDirection(DUSK);
    expect(dawn[0]).toBeGreaterThan(0);
    expect(dusk[0]).toBeLessThan(0);
    // Noon shows a horizontal tilt component while keeping the sun high.
    const noonTilt = Math.hypot(noon[0], noon[2]);
    expect(noonTilt).toBeGreaterThan(0.25);
    expect(noon[1]).toBeGreaterThan(0.5);
  });
});
