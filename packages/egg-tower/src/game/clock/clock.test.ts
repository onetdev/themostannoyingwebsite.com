import {
  advanceClock,
  DAWN,
  DAY_LENGTH_SECONDS,
  DUSK,
  getEffectiveTimeOfDay,
  getPhase,
  isNight,
  NOON,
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
    expect(getPhase(DAWN)).toBe('morning');
    expect(getPhase(0.35)).toBe('morning');
    expect(getPhase(0.45)).toBe('noon');
    expect(getPhase(NOON)).toBe('noon');
    expect(getPhase(0.7)).toBe('dusk');
    expect(getPhase(DUSK)).toBe('night');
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
    const quarter = DAY_LENGTH_SECONDS / 4;
    const noon = advanceClock(DAWN, quarter);
    expect(noon.timeOfDay).toBeCloseTo(NOON, 6);
    expect(noon.dawnsCrossed).toBe(0);

    // Dusk to the next dawn is half a day.
    const nextDawn = advanceClock(DUSK, DAY_LENGTH_SECONDS / 2);
    expect(nextDawn.timeOfDay).toBeCloseTo(DAWN, 6);
    expect(nextDawn.dawnsCrossed).toBe(1);

    const twoDays = advanceClock(0.1, DAY_LENGTH_SECONDS * 2);
    expect(twoDays.timeOfDay).toBeCloseTo(0.1, 6);
    expect(twoDays.dawnsCrossed).toBe(2);

    expect(advanceClock(0.4, -1)).toEqual({ timeOfDay: 0.4, dawnsCrossed: 0 });
  });
});
