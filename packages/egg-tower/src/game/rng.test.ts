import { worldConfig } from '#/config';
import { nextRandom } from './rng';

describe('nextRandom', () => {
  it('advances the seed and returns a value in [0, 1)', () => {
    const first = nextRandom(worldConfig.initialRngSeed);
    const second = nextRandom(first.seed);
    expect(first.seed).not.toBe(worldConfig.initialRngSeed);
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
    expect(run(worldConfig.initialRngSeed)).toEqual(
      run(worldConfig.initialRngSeed),
    );
  });
});
