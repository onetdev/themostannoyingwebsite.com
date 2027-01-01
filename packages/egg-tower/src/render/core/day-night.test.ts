import { clockConfig } from '#/config';
import {
  getDayNightLighting,
  getNightness,
  getSunDirection,
  getVehicleLightness,
} from './day-night';

describe('day-night lighting', () => {
  it('is dark at midnight and bright at noon', () => {
    const midnight = getDayNightLighting(0);
    const midday = getDayNightLighting(clockConfig.phases.noon);
    expect(midnight.ambient).toBeLessThan(midday.ambient);
    expect(midnight.skyTop[0]).toBeLessThan(midday.skyTop[0]);
    expect(midnight.skyTop[1]).toBeLessThan(midday.skyTop[1]);
    expect(midday.ambient).toBeCloseTo(0.58, 2);
    expect(midnight.skyTop[0]).toBeLessThan(0.05);
    expect(midnight.skyTop[1]).toBeLessThan(0.06);
  });

  it('tints the night blue and fades the sun + shadows to zero', () => {
    const midnight = getDayNightLighting(0);
    const midday = getDayNightLighting(clockConfig.phases.noon);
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

  it('warms the horizon at dawn and dusk and repeats every cycle', () => {
    const dawn = getDayNightLighting(clockConfig.phases.dawn);
    const dusk = getDayNightLighting(clockConfig.phases.dusk);
    expect(dawn.skyHorizon[0]).toBeGreaterThan(dawn.skyHorizon[2]);
    expect(dusk.skyHorizon[0]).toBeGreaterThan(dusk.skyHorizon[2]);
    const a = getDayNightLighting(0.3);
    const b = getDayNightLighting(0.3);
    expect(a).toEqual(b);
  });

  it('moves the sun east (dawn) to west (dusk), tilting the noon arc', () => {
    const dawn = getSunDirection(clockConfig.phases.dawn);
    const noon = getSunDirection(clockConfig.phases.noon);
    const dusk = getSunDirection(clockConfig.phases.dusk);
    expect(dawn[0]).toBeGreaterThan(0);
    expect(dusk[0]).toBeLessThan(0);
    // Noon shows a horizontal tilt component while keeping the sun high.
    const noonTilt = Math.hypot(noon[0], noon[2]);
    expect(noonTilt).toBeGreaterThan(0.25);
    expect(noon[1]).toBeGreaterThan(0.5);
  });

  it('keeps vehicle lights off through the bright day and on at night', () => {
    const { phases } = clockConfig;
    // Bright daytime: mornings, noon and afternoons are completely off.
    for (const t of [phases.dawn + 0.02, 0.35, phases.noon, 0.65, 0.72]) {
      expect(getVehicleLightness(t)).toBe(0);
    }
    // Deep night: fully on.
    for (const t of [0, 0.1, 0.2, 0.9, phases.nightStart + 0.05]) {
      expect(getVehicleLightness(t)).toBe(1);
    }
    // Short smooth fade around dusk and dawn (no pop).
    expect(getVehicleLightness(0.75)).toBe(0);
    expect(getVehicleLightness(0.76)).toBeGreaterThan(0);
    expect(getVehicleLightness(0.77)).toBeLessThan(1);
    expect(getVehicleLightness(0.78)).toBe(1);
    expect(getVehicleLightness(0.24)).toBeGreaterThan(0);
    expect(getVehicleLightness(0.25)).toBe(0);
    // Clock-lock overrides switch the lighting immediately.
    expect(getVehicleLightness(phases.noon, 'midnight')).toBe(1);
    expect(getVehicleLightness(0, 'noon')).toBe(0);
  });
});
