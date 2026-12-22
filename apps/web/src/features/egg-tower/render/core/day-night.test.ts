import {
  DAY_NIGHT_CYCLE_SECONDS,
  getDayNightLighting,
  getNightness,
} from './day-night';

describe('day-night lighting', () => {
  it('is dark at midnight and bright at midday', () => {
    const midnight = getDayNightLighting(DAY_NIGHT_CYCLE_SECONDS * 0.75);
    const midday = getDayNightLighting(DAY_NIGHT_CYCLE_SECONDS * 0.25);
    expect(midnight.ambient).toBeLessThan(midday.ambient);
    expect(midnight.sky[0]).toBeLessThan(midday.sky[0]);
    expect(midnight.sky[1]).toBeLessThan(midday.sky[1]);
    // Night is significantly darker than v2 so lit lamps matter.
    expect(midnight.ambient).toBeLessThan(0.15);
    expect(midday.ambient).toBeCloseTo(0.58, 2);
    expect(midnight.sky[0]).toBeLessThan(0.05);
    expect(midnight.sky[1]).toBeLessThan(0.06);
  });

  it('tints the night blue rather than plain grey', () => {
    const midnight = getDayNightLighting(DAY_NIGHT_CYCLE_SECONDS * 0.75);
    const midday = getDayNightLighting(DAY_NIGHT_CYCLE_SECONDS * 0.25);
    // Blue channel dominates at night.
    expect(midnight.sky[2]).toBeGreaterThan(midnight.sky[0]);
    expect(midnight.sky[2]).toBeGreaterThan(midnight.sky[1]);
    expect(midnight.sunColor[2]).toBeGreaterThan(midnight.sunColor[0]);
    // Still darker overall than midday.
    expect(midnight.sky[0] + midnight.sky[1]).toBeLessThan(
      midday.sky[0] + midday.sky[1],
    );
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

  it('warms the sky at dusk and repeats every cycle', () => {
    const dusk = getDayNightLighting(DAY_NIGHT_CYCLE_SECONDS * 0.5);
    expect(dusk.sky[0]).toBeGreaterThan(dusk.sky[2]);
    // Elapsed time wraps cleanly across cycles.
    const a = getDayNightLighting(10);
    const b = getDayNightLighting(10 + DAY_NIGHT_CYCLE_SECONDS);
    expect(a).toEqual(b);
  });

  it('locks lighting to midnight or noon when a time override is given', () => {
    const midnight = getDayNightLighting(0, 'midnight');
    const noon = getDayNightLighting(0, 'noon');
    expect(midnight.ambient).toBeLessThan(noon.ambient);
    expect(getNightness(midnight)).toBeCloseTo(1, 1);
    expect(getNightness(noon)).toBeCloseTo(0, 1);
    expect(getDayNightLighting(30, 'midnight')).toEqual(midnight);
    expect(getDayNightLighting(90, 'noon')).toEqual(noon);
  });
});
