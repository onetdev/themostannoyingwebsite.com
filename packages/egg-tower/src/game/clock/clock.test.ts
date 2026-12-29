import {
  advanceClock,
  getEffectiveTimeOfDay,
  getPhase,
  isNight,
  wrapTimeOfDay,
} from './clock';

describe('egg tower clock', () => {
  it('starts at dawn 0.25 and wraps time-of-day', () => {
    expect(wrapTimeOfDay(0)).toBe(0);
    expect(wrapTimeOfDay(1)).toBe(0);
    expect(wrapTimeOfDay(-0.25)).toBe(0.75);
    expect(wrapTimeOfDay(1.25)).toBe(0.25);
  });

  it('maps spec phase boundaries', () => {
    expect(getPhase(0)).toBe('night');
    expect(getPhase(0.24)).toBe('night');
    expect(getPhase(0.25)).toBe('morning');
    expect(getPhase(0.35)).toBe('morning');
    expect(getPhase(0.45)).toBe('noon');
    expect(getPhase(0.5)).toBe('noon');
    expect(getPhase(0.7)).toBe('dusk');
    expect(getPhase(0.75)).toBe('night');
    expect(getPhase(0.9)).toBe('night');
  });

  it('pins time-of-day to midnight or noon when overridden', () => {
    expect(getEffectiveTimeOfDay({ timeOfDay: 0.4 }, 'midnight')).toBe(0);
    expect(getEffectiveTimeOfDay({ timeOfDay: 0.4 }, 'noon')).toBe(0.5);
    expect(getEffectiveTimeOfDay({ timeOfDay: 0.4 }, null)).toBe(0.4);
    expect(isNight(0.4, 'midnight')).toBe(true);
    expect(isNight(0.9, 'noon')).toBe(false);
  });

  it('advances by real seconds and counts dawn crossings', () => {
    // A 240 s day: 60 s from dawn (0.25) reaches noon (0.5).
    const noon = advanceClock(0.25, 60);
    expect(noon.timeOfDay).toBeCloseTo(0.5, 6);
    expect(noon.dawnsCrossed).toBe(0);

    // Dusk to the next dawn is half a day (120 s).
    const nextDawn = advanceClock(0.75, 120);
    expect(nextDawn.timeOfDay).toBeCloseTo(0.25, 6);
    expect(nextDawn.dawnsCrossed).toBe(1);

    const twoDays = advanceClock(0.1, 480);
    expect(twoDays.timeOfDay).toBeCloseTo(0.1, 6);
    expect(twoDays.dawnsCrossed).toBe(2);

    expect(advanceClock(0.4, -1)).toEqual({ timeOfDay: 0.4, dawnsCrossed: 0 });
  });
});
