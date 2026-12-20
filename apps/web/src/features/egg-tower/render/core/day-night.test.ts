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

  it('warms the sky at dusk and repeats every cycle', () => {
    const dusk = getDayNightLighting(DAY_NIGHT_CYCLE_SECONDS * 0.5);
    expect(dusk.sky[0]).toBeGreaterThan(dusk.sky[2]);
    // Elapsed time wraps cleanly across cycles.
    const a = getDayNightLighting(10);
    const b = getDayNightLighting(10 + DAY_NIGHT_CYCLE_SECONDS);
    expect(a).toEqual(b);
  });
});
