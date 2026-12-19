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

  it('lays eggs out in a row for farm displays', () => {
    expect(getEggSlotPosition('row', 0)).toEqual([-0.15, 0.16, 0]);
    expect(getEggSlotPosition('row', 1)).toEqual([0.15, 0.16, 0]);
  });
});

describe('crate egg layout', () => {
  it('fills a 2x2 base inside the crate and then stacks layers upward', () => {
    const base = [0, 1, 2, 3].map((index) =>
      getEggSlotPosition('crate', index),
    );
    expect(new Set(base.map((slot) => `${slot[0]}:${slot[2]}`)).size).toBe(4);
    expect(new Set(base.map((slot) => slot[1])).size).toBe(1);
    expect(base.map((slot) => Math.abs(slot[0]))).toEqual([
      0.13, 0.13, 0.13, 0.13,
    ]);
    expect(base.map((slot) => Math.abs(slot[2]))).toEqual([
      0.13, 0.13, 0.13, 0.13,
    ]);

    const fifth = getEggSlotPosition('crate', 4);
    expect(fifth[0]).toBe(base[0]?.[0]);
    expect(fifth[2]).toBe(base[0]?.[2]);
    expect(fifth[1]).toBeGreaterThan(base[0]?.[1] ?? 0);
  });
});
