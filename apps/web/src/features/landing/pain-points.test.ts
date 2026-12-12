import { PUBLIC_PAIN_POINT_LIST } from '@/stores';
import { PAIN_POINT_CATALOG, PAIN_POINT_CATEGORIES } from './pain-points';

describe('PAIN_POINT_CATALOG', () => {
  it('covers every public pain point exactly once', () => {
    const keys = PAIN_POINT_CATALOG.map((item) => item.key);

    expect([...keys].sort()).toEqual([...PUBLIC_PAIN_POINT_LIST].sort());
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('assigns every entry a known category', () => {
    for (const item of PAIN_POINT_CATALOG) {
      expect(PAIN_POINT_CATEGORIES).toContain(item.category);
    }
  });

  it('keeps categories clustered in the declared order', () => {
    const categories = PAIN_POINT_CATALOG.map((item) => item.category);
    const firstSeen = categories.filter(
      (category, index) => categories.indexOf(category) === index,
    );

    expect(firstSeen).toEqual(PAIN_POINT_CATEGORIES);
  });
});
