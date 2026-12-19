/**
 * Shared day/night clock used by rendering, the HUD and simulation rules.
 * One full cycle lasts 120 seconds (two in-game days). The night window is the
 * "midnight core" of the cycle: 60% through (dusk ends) to 95% (dawn).
 */
export const DAY_NIGHT_CYCLE_SECONDS = 120;
export const NIGHT_START_PHASE = 0.6;
export const NIGHT_END_PHASE = 0.95;

export type DayPhase = 'morning' | 'noon' | 'dusk' | 'night';

export function getCyclePhase(elapsed: number): number {
  const cycle = DAY_NIGHT_CYCLE_SECONDS;
  return (((elapsed % cycle) + cycle) % cycle) / cycle;
}

export function getDayNumber(elapsed: number): number {
  return Math.floor(Math.max(0, elapsed) / DAY_NIGHT_CYCLE_SECONDS) + 1;
}

export function isNight(elapsed: number): boolean {
  const phase = getCyclePhase(elapsed);
  return phase >= NIGHT_START_PHASE && phase < NIGHT_END_PHASE;
}

export function getDayPhase(elapsed: number): DayPhase {
  const phase = getCyclePhase(elapsed);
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
export function secondsUntilNight(elapsed: number): number {
  const phase = getCyclePhase(elapsed);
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
export function secondsUntilDawn(elapsed: number): number {
  const phase = getCyclePhase(elapsed);
  if (!(phase >= NIGHT_START_PHASE && phase < NIGHT_END_PHASE)) {
    return 0;
  }
  return (NIGHT_END_PHASE - phase) * DAY_NIGHT_CYCLE_SECONDS;
}
