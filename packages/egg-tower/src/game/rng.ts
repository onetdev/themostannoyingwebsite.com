import { mulberry32Step } from '@maw/utils/random';
import { EGG_TOWER_CONFIG } from '#/config';
import type { GameState } from './types';

export interface RandomResult {
  seed: number;
  value: number;
}

export const INITIAL_RNG_SEED = EGG_TOWER_CONFIG.world.initialRngSeed;

/**
 * Deterministic PRNG step backed by the shared `mulberry32Step` mixing so the
 * save can persist the seed explicitly and tests stay reproducible.
 */
export function nextRandom(seed: number): RandomResult {
  return mulberry32Step(seed);
}

/** Draws a uniform value in [0, 1) and advances `state.rngState`. */
export function nextRandomValue(state: Pick<GameState, 'rngState'>): number {
  const result = nextRandom(state.rngState);
  state.rngState = result.seed;
  return result.value;
}

/** Draws a uniform value in [min, max) and advances `state.rngState`. */
export function nextRandomBetween(
  state: Pick<GameState, 'rngState'>,
  min: number,
  max: number,
): number {
  return min + (max - min) * nextRandomValue(state);
}
