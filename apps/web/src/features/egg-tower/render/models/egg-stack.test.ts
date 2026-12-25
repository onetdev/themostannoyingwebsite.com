import { getEggSlotPosition } from './egg-stack-layout';

describe('egg stack layout', () => {
  it('stacks eggs upward on a single vertical tower above the character', () => {
    const first = getEggSlotPosition('tower', 0);
    const second = getEggSlotPosition('tower', 1);
    const third = getEggSlotPosition('tower', 2);

    expect(second[1]).toBeGreaterThan(first[1]);
    expect(third[1]).toBeGreaterThan(second[1]);
    expect(Math.abs(first[0])).toBeLessThanOrEqual(0.05);
    expect(Math.abs(second[0])).toBeLessThanOrEqual(0.05);
  });
});

describe('crate egg layout', () => {});
