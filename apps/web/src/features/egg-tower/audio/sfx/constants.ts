'use client';

export const MASTER_GAIN = 0.7;
export const NOISE_SECONDS = 2;
export const MIN_FREQUENCY = 20;
export const DEFAULT_ATTACK = 0.005;
export const DWELL_BUFFER_SECONDS = 0.68;
export const HUM_BUFFER_SECONDS = 3;
export const HUM_BASE_HZ = 55;
/** Data-center ambience builds with each purchased level (max level 5). */
export const HUM_MAX_LEVEL = 5;
/** Hum gain ramps from this floor at level 1 up to 1.0 at max level. */
export const HUM_BASE_GAIN = 0.38;
export const HUM_GAIN_PER_LEVEL = 0.12;
/** Pitch rises a little per level so a tall rack stack sounds denser. */
export const HUM_PITCH_PER_LEVEL = 0.07;
export const BANK_TICK_COUNT = 8;
export const BANK_TICK_INTERVAL = 0.17;
export const BANK_PITCHES = [0.94, 1.02, 0.98, 1.08, 0.92, 1.05, 0.96, 1];

export function jitter(min = 0.94, max = 1.08): number {
  return min + Math.random() * (max - min);
}
