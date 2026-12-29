import { clockConfig } from '#/config';

/**
 * Single normalized game clock. `timeOfDay` runs 0..1 around one in-game day:
 * 0.0 = midnight, 0.25 = dawn, 0.5 = noon, 0.75 = dusk. A day starts at dawn,
 * so crossing 0.25 rolls the day counter and resets the daily ledger.
 *
 * `elapsed` (monotonic simulated seconds) lives beside the clock in GameState
 * for animations and stat-history sampling; it is not used for time-of-day.
 */

const { phases: clockPhases } = clockConfig;

export type DayPhase = 'morning' | 'noon' | 'dusk' | 'night';

export type TimeOverride = 'midnight' | 'noon' | null;

export interface ClockState {
  timeOfDay: number;
  day: number;
}

export interface ClockAdvance {
  timeOfDay: number;
  /** How many dawn boundaries were crossed this step (0 or more). */
  dawnsCrossed: number;
}

export function wrapTimeOfDay(value: number): number {
  const wrapped = value - Math.floor(value);
  // Guard against -0 and floating point landing exactly on 1.
  return wrapped === 0 || wrapped === 1 ? 0 : wrapped;
}

/** Time-of-day with cheat overrides applied; state itself keeps running time. */
export function getEffectiveTimeOfDay(
  clock: { timeOfDay: number },
  override?: TimeOverride,
): number {
  if (override === 'midnight') {
    return clockPhases.midnight;
  }
  if (override === 'noon') {
    return clockPhases.noon;
  }
  return clock.timeOfDay;
}

export function getPhase(timeOfDay: number, override?: TimeOverride): DayPhase {
  const t = getEffectiveTimeOfDay({ timeOfDay }, override);
  if (t >= clockPhases.nightStart || t < clockPhases.nightEnd) {
    return 'night';
  }
  if (t < clockPhases.morningEnd) {
    return 'morning';
  }
  if (t < clockPhases.noonEnd) {
    return 'noon';
  }
  return 'dusk';
}

export function isNight(timeOfDay: number, override?: TimeOverride): boolean {
  return getPhase(timeOfDay, override) === 'night';
}

/** Evening begins at dusk; the Sleep pad is usable from here on. */
export function isEvening(timeOfDay: number, override?: TimeOverride): boolean {
  const t = getEffectiveTimeOfDay({ timeOfDay }, override);
  return t >= clockPhases.nightStart;
}

/** Seconds of real time until night begins (0 while night). */
export function secondsUntilNight(
  timeOfDay: number,
  override?: TimeOverride,
): number {
  const t = getEffectiveTimeOfDay({ timeOfDay }, override);
  if (isNight(t, override)) {
    return 0;
  }
  return (clockPhases.nightStart - t) * clockConfig.dayLengthSeconds;
}

/** Seconds until dawn (0 during the day, full night remainder at night). */
export function secondsUntilDawn(
  timeOfDay: number,
  override?: TimeOverride,
): number {
  const t = getEffectiveTimeOfDay({ timeOfDay }, override);
  if (!isNight(t, override)) {
    return 0;
  }
  const delta =
    t < clockPhases.nightEnd
      ? clockPhases.nightEnd - t
      : 1 - t + clockPhases.nightEnd;
  return delta * clockConfig.dayLengthSeconds;
}

/**
 * Advances `timeOfDay` by `dt` real seconds and reports how many dawn
 * boundaries (0.25) were crossed, so the caller can roll the day.
 */
export function advanceClock(timeOfDay: number, dt: number): ClockAdvance {
  if (!Number.isFinite(dt) || dt <= 0) {
    return { timeOfDay, dawnsCrossed: 0 };
  }
  const total = timeOfDay + dt / clockConfig.dayLengthSeconds;
  const dawnsCrossed =
    Math.floor(total - clockPhases.dawn) -
    Math.floor(timeOfDay - clockPhases.dawn);
  return { timeOfDay: wrapTimeOfDay(total), dawnsCrossed };
}

/**
 * Advances to dawn (the next morning). Returns the new time-of-day and whether
 * a dawn boundary was crossed (it always is, including when already at dawn:
 * sleeping from dawn wakes on the following day).
 */
export function sleepToDawn(
  timeOfDay: number,
  override?: TimeOverride,
): ClockAdvance {
  if (override === 'midnight' || override === 'noon') {
    return { timeOfDay, dawnsCrossed: 0 };
  }
  return { timeOfDay: clockPhases.dawn, dawnsCrossed: 1 };
}

/** Formats time-of-day as a display day number starting at 1. */
export function getDayDisplay(day: number): number {
  return Math.max(1, Math.floor(day));
}
