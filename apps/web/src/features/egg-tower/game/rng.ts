export interface RandomResult {
  seed: number;
  value: number;
}

export const INITIAL_RNG_SEED = 0x1a2b3c4d;

/**
 * Small deterministic PRNG (mulberry32-style mixing) so customer flow stays
 * reproducible for tests while still feeling random in play.
 */
export function nextRandom(seed: number): RandomResult {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { seed: t >>> 0, value };
}

export function randomRange(
  seed: number,
  min: number,
  max: number,
): RandomResult & { value: number } {
  const result = nextRandom(seed);
  return {
    seed: result.seed,
    value: min + (max - min) * result.value,
  };
}
