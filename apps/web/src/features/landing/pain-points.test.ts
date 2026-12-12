import { PUBLIC_PAIN_POINT_LIST } from '@/stores';
import { PAIN_POINT_CATALOG } from './pain-points';

describe('PAIN_POINT_CATALOG', () => {
  it('covers every public pain point exactly once', () => {
    const keys = PAIN_POINT_CATALOG.map((item) => item.key);

    expect([...keys].sort()).toEqual([...PUBLIC_PAIN_POINT_LIST].sort());
    expect(new Set(keys).size).toBe(keys.length);
  });
});
