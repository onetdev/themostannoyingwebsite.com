import { INITIAL_RNG_SEED, nextRandom } from './rng';

describe('nextRandom', () => {
  it('advances the seed and returns a value in [0, 1)', () => {
    const first = nextRandom(INITIAL_RNG_SEED);
    const second = nextRandom(first.seed);
    expect(first.seed).not.toBe(INITIAL_RNG_SEED);
    expect(second.seed).not.toBe(first.seed);
    expect(first.value).toBeGreaterThanOrEqual(0);
    expect(first.value).toBeLessThan(1);
    expect(second.value).toBeGreaterThanOrEqual(0);
    expect(second.value).toBeLessThan(1);
  });

  it('is deterministic for the same seed sequence', () => {
    const run = (seed: number) =>
      Array.from({ length: 5 }, () => {
        const next = nextRandom(seed);
        seed = next.seed;
        return next.value;
      });
    expect(run(INITIAL_RNG_SEED)).toEqual(run(INITIAL_RNG_SEED));
  });
});
