import {
  DAY_NIGHT_CYCLE_SECONDS,
  getCyclePhase,
  getDayPhase,
  isEvening,
  isNight,
  MORNING_PHASE,
  NIGHT_END_PHASE,
  NIGHT_START_PHASE,
  secondsUntilDawn,
  secondsUntilMorning,
  secondsUntilNight,
  sleepUntilMorning,
} from './day-cycle';

describe('egg tower day cycle', () => {
  it('is only night inside the midnight core window', () => {
    const cycle = DAY_NIGHT_CYCLE_SECONDS;
    expect(isNight(cycle * 0.25)).toBe(false);
    expect(isNight(cycle * 0.5)).toBe(false);
    expect(isNight(cycle * (NIGHT_START_PHASE + 0.01))).toBe(true);
    expect(isNight(cycle * 0.8)).toBe(true);
    expect(isNight(cycle * (NIGHT_END_PHASE + 0.01))).toBe(false);
  });

  it('reports phases and wraps across cycles', () => {
    expect(getDayPhase(0)).toBe('morning');
    expect(getDayPhase(DAY_NIGHT_CYCLE_SECONDS * 0.3)).toBe('noon');
    expect(getDayPhase(DAY_NIGHT_CYCLE_SECONDS * 0.55)).toBe('dusk');
    expect(getDayPhase(DAY_NIGHT_CYCLE_SECONDS * 0.75)).toBe('night');
    expect(
      isNight(DAY_NIGHT_CYCLE_SECONDS * 0.75 + DAY_NIGHT_CYCLE_SECONDS * 4),
    ).toBe(true);
  });

  it('pins the cycle phase to midnight or noon when a time override is given', () => {
    const cycle = DAY_NIGHT_CYCLE_SECONDS;
    expect(getCyclePhase(0, 'midnight')).toBe(0.75);
    expect(getCyclePhase(0, 'noon')).toBe(0.25);
    expect(getCyclePhase(cycle * 0.5, 'midnight')).toBe(0.75);
    expect(getCyclePhase(cycle * 0.5, 'noon')).toBe(0.25);
    expect(getCyclePhase(0, null)).toBe(0);
  });

  it('reports night at midnight and noon during a time override', () => {
    expect(isNight(0, 'midnight')).toBe(true);
    expect(getDayPhase(0, 'midnight')).toBe('night');
    expect(isNight(0, 'noon')).toBe(false);
    expect(getDayPhase(0, 'noon')).toBe('noon');
    expect(secondsUntilNight(0, 'midnight')).toBe(0);
    expect(secondsUntilDawn(0, 'midnight')).toBeCloseTo(
      (NIGHT_END_PHASE - 0.75) * DAY_NIGHT_CYCLE_SECONDS,
      2,
    );
    expect(secondsUntilNight(0, 'noon')).toBeCloseTo(
      (NIGHT_START_PHASE - 0.25) * DAY_NIGHT_CYCLE_SECONDS,
      2,
    );
  });

  it('counts down to night and dawn correctly', () => {
    const cycle = DAY_NIGHT_CYCLE_SECONDS;
    expect(secondsUntilNight(cycle * 0.75)).toBe(0);
    expect(secondsUntilNight(0)).toBeCloseTo(NIGHT_START_PHASE * cycle, 2);
    expect(secondsUntilDawn(cycle * 0.75)).toBeCloseTo(
      (NIGHT_END_PHASE - 0.75) * cycle,
      2,
    );
    expect(secondsUntilDawn(cycle * 0.25)).toBe(0);
  });

  it('reports evening from dusk onward and through the night', () => {
    const cycle = DAY_NIGHT_CYCLE_SECONDS;
    expect(isEvening(cycle * 0.25)).toBe(false);
    expect(isEvening(cycle * 0.59)).toBe(false);
    expect(isEvening(cycle * 0.6)).toBe(true);
    expect(isEvening(cycle * 0.75)).toBe(true);
    expect(isEvening(cycle * 0.96)).toBe(true);
    // Noon is pinned in the day, midnight in the evening.
    expect(isEvening(0, 'noon')).toBe(false);
    expect(isEvening(0, 'midnight')).toBe(true);
  });

  it('sleeps ahead to the next morning at phase 0.25', () => {
    const cycle = DAY_NIGHT_CYCLE_SECONDS;
    const fromEvening = sleepUntilMorning(cycle * 0.6);
    expect(getCyclePhase(fromEvening)).toBeCloseTo(MORNING_PHASE, 6);
    expect(fromEvening).toBeCloseTo(cycle * 1.25, 6);
    const fromMidnight = sleepUntilMorning(cycle * 0.75);
    expect(getCyclePhase(fromMidnight)).toBeCloseTo(MORNING_PHASE, 6);
    expect(fromMidnight).toBeGreaterThan(cycle * 0.75);
    // Already before morning: wake at this cycle's morning.
    expect(sleepUntilMorning(0)).toBeCloseTo(cycle * MORNING_PHASE, 6);
    // At morning exactly, sleep advances to the next morning.
    expect(sleepUntilMorning(cycle * MORNING_PHASE)).toBeCloseTo(
      cycle * 1.25,
      6,
    );
    // A cheat-locked clock never advances.
    expect(sleepUntilMorning(cycle * 0.75, 'midnight')).toBe(cycle * 0.75);
  });

  it('counts down to the next morning phase', () => {
    const cycle = DAY_NIGHT_CYCLE_SECONDS;
    expect(secondsUntilMorning(cycle * 0.6)).toBeCloseTo(
      (1 - 0.6 + MORNING_PHASE) * cycle,
      6,
    );
    expect(secondsUntilMorning(0)).toBeCloseTo(MORNING_PHASE * cycle, 6);
    expect(secondsUntilMorning(cycle * 0.75)).toBeCloseTo(
      (1 - 0.75 + MORNING_PHASE) * cycle,
      6,
    );
  });
});
