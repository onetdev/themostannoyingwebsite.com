import { EXPERIMENT_REGISTRY } from '@/core/experiments';
import { PAIN_POINT_CATALOG } from './pain-points';

describe('PAIN_POINT_CATALOG', () => {
  it('projects every public experiment in registry order', () => {
    expect(PAIN_POINT_CATALOG.map((item) => item.key)).toEqual(
      EXPERIMENT_REGISTRY.public.map((entry) => entry.key),
    );
  });

  it('has unique keys', () => {
    const keys = PAIN_POINT_CATALOG.map((item) => item.key);

    expect(new Set(keys).size).toBe(keys.length);
  });
});
