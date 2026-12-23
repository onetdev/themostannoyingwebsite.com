import type { TimeOverride } from '../types';

/**
 * Shared day/night clock used by rendering, the HUD and simulation rules.
 * One full cycle lasts 120 seconds (two in-game days). The night window is the
 * "midnight core" of the cycle: 60% through (dusk ends) to 95% (dawn).
 */
export const DAY_NIGHT_CYCLE_SECONDS = 120;
export const NIGHT_START_PHASE = 0.6;
export const NIGHT_END_PHASE = 0.95;
export const MIDNIGHT_PHASE = 0.75;
export const NOON_PHASE = 0.25;
/** Clock phase the sleep action wakes the farm up at (morning). */
export const MORNING_PHASE = 0.25;

export type DayPhase = 'morning' | 'noon' | 'dusk' | 'night';

/** Frozen phase for a cheat-locked clock, or `null` when the clock runs free. */
export function getOverridePhase(
  override: TimeOverride | undefined,
): number | null {
  if (override === 'midnight') {
    return MIDNIGHT_PHASE;
  }
  if (override === 'noon') {
    return NOON_PHASE;
  }
  return null;
}

export function getCyclePhase(
  elapsed: number,
  override?: TimeOverride,
): number {
  const locked = getOverridePhase(override);
  if (locked !== null) {
    return locked;
  }
  const cycle = DAY_NIGHT_CYCLE_SECONDS;
  return (((elapsed % cycle) + cycle) % cycle) / cycle;
}

export function getDayNumber(elapsed: number): number {
  return Math.floor(Math.max(0, elapsed) / DAY_NIGHT_CYCLE_SECONDS) + 1;
}

export function isNight(elapsed: number, override?: TimeOverride): boolean {
  const phase = getCyclePhase(elapsed, override);
  return phase >= NIGHT_START_PHASE && phase < NIGHT_END_PHASE;
}

/**
 * Evening begins when the night window opens (`NIGHT_START_PHASE`, 0.6). The
 * Sleep pad appears from evening on, so this is the sleep-availability check.
 */
export function isEvening(elapsed: number, override?: TimeOverride): boolean {
  return getCyclePhase(elapsed, override) >= NIGHT_START_PHASE;
}

/** Seconds until the next morning phase (0.25) starts, wrapping the cycle. */
export function secondsUntilMorning(
  elapsed: number,
  override?: TimeOverride,
): number {
  const cycle = DAY_NIGHT_CYCLE_SECONDS;
  const phase = getCyclePhase(elapsed, override);
  const delta =
    phase < MORNING_PHASE ? MORNING_PHASE - phase : 1 - phase + MORNING_PHASE;
  return delta * cycle;
}

/**
 * Elapsed time at the next morning (phase `MORNING_PHASE`, 0.25). Pure: the
 * caller advances `elapsed` with this value. Used when the worker sleeps
 * through the night.
 */
export function sleepUntilMorning(
  elapsed: number,
  override?: TimeOverride,
): number {
  if (getOverridePhase(override) !== null) {
    // A cheat-locked clock never moves, so sleeping cannot advance it.
    return elapsed;
  }
  const cycle = DAY_NIGHT_CYCLE_SECONDS;
  const phase = getCyclePhase(elapsed);
  const delta =
    phase < MORNING_PHASE ? MORNING_PHASE - phase : 1 - phase + MORNING_PHASE;
  // Snap to the cycle's exact morning boundary: float error in the phase
  // round-trip would otherwise leak into the HUD phase label.
  const cycles = Math.round((elapsed + delta * cycle) / cycle);
  return cycles * cycle + MORNING_PHASE * cycle;
}

export function getDayPhase(
  elapsed: number,
  override?: TimeOverride,
): DayPhase {
  const phase = getCyclePhase(elapsed, override);
  if (phase >= NIGHT_START_PHASE && phase < NIGHT_END_PHASE) {
    return 'night';
  }
  if (phase < 0.2) {
    return 'morning';
  }
  if (phase < 0.5) {
    return 'noon';
  }
  return 'dusk';
}

/** Seconds until the next night window begins (0 while night). */
export function secondsUntilNight(
  elapsed: number,
  override?: TimeOverride,
): number {
  const phase = getCyclePhase(elapsed, override);
  if (phase >= NIGHT_START_PHASE && phase < NIGHT_END_PHASE) {
    return 0;
  }
  const delta =
    phase < NIGHT_START_PHASE
      ? NIGHT_START_PHASE - phase
      : 1 - phase + NIGHT_START_PHASE;
  return delta * DAY_NIGHT_CYCLE_SECONDS;
}

/** Seconds remaining in the current night window (0 outside night). */
export function secondsUntilDawn(
  elapsed: number,
  override?: TimeOverride,
): number {
  const phase = getCyclePhase(elapsed, override);
  if (!(phase >= NIGHT_START_PHASE && phase < NIGHT_END_PHASE)) {
    return 0;
  }
  return (NIGHT_END_PHASE - phase) * DAY_NIGHT_CYCLE_SECONDS;
}
