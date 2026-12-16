import en from '@/i18n/messages/en';
import {
  EXPERIMENT_CATEGORIES,
  type ExperimentCategory,
  getExperimentCategory,
} from './facade';
import { EXPERIMENT_REGISTRY, type ExperimentKey } from './registry';

function resolveMessage(path: string): unknown {
  return path.split('.').reduce<unknown>((value, part) => {
    if (typeof value !== 'object' || value === null) {
      return undefined;
    }

    return (value as Record<string, unknown>)[part];
  }, en);
}

function categoryOf(key: ExperimentKey) {
  const entry = EXPERIMENT_REGISTRY.all.find((item) => item.key === key);

  if (!entry) {
    throw new Error(`Unknown experiment "${key}"`);
  }

  return entry.category;
}

describe('EXPERIMENT_REGISTRY', () => {
  it('has no duplicate keys', () => {
    const keys = EXPERIMENT_REGISTRY.all.map(({ key }) => key);

    expect(new Set(keys).size).toBe(keys.length);
  });

  it('splits every entry into exactly one exposure', () => {
    expect(
      EXPERIMENT_REGISTRY.public.length + EXPERIMENT_REGISTRY.internal.length,
    ).toBe(EXPERIMENT_REGISTRY.all.length);
    expect(
      EXPERIMENT_REGISTRY.public.every((entry) => entry.exposure === 'public'),
    ).toBe(true);
    expect(
      EXPERIMENT_REGISTRY.internal.every(
        (entry) => entry.exposure === 'internal',
      ),
    ).toBe(true);
  });

  it('provides a default for every experiment', () => {
    for (const { key } of EXPERIMENT_REGISTRY.all) {
      expect(typeof EXPERIMENT_REGISTRY.defaults[key]).toBe('boolean');
    }
  });

  it('orders entries by category, then by per-category order', () => {
    const expected = [...EXPERIMENT_REGISTRY.all].sort((a, b) => {
      const categoryDelta =
        EXPERIMENT_CATEGORIES.findIndex(
          (category) => category.id === a.category,
        ) -
        EXPERIMENT_CATEGORIES.findIndex(
          (category) => category.id === b.category,
        );

      return categoryDelta !== 0 ? categoryDelta : a.order - b.order;
    });

    expect(EXPERIMENT_REGISTRY.all.map(({ key }) => key)).toEqual(
      expected.map(({ key }) => key),
    );
  });

  it('keeps the documented category membership', () => {
    expect(categoryOf('historySpam')).toBe('browserHijacking');
    expect(categoryOf('exitPrompt')).toBe('browserHijacking');
    expect(categoryOf('promotions.oneByOne')).toBe('popupsAndOverlays');
  });

  it('uses a unique order inside each category', () => {
    for (const category of EXPERIMENT_CATEGORIES) {
      const orders = EXPERIMENT_REGISTRY.public
        .filter((entry) => entry.category === category.id)
        .map((entry) => entry.order);

      expect(new Set(orders).size).toBe(orders.length);
    }
  });

  it('exposes typed category descriptors', () => {
    expect(getExperimentCategory('interactionSabotage').labelKey).toBe(
      'experiments.categories.interactionSabotage',
    );
    expect(() => getExperimentCategory('nope' as ExperimentCategory)).toThrow(
      'Unknown experiment category "nope"',
    );
  });

  it.each(EXPERIMENT_CATEGORIES)('resolves the label for $id', (category) => {
    expect(typeof resolveMessage(category.labelKey)).toBe('string');
  });

  it.each(EXPERIMENT_REGISTRY.public)('resolves the copy for $key', (entry) => {
    expect(typeof resolveMessage(entry.labelKey)).toBe('string');
    expect(typeof resolveMessage(entry.hintKey)).toBe('string');
  });

  it.each(EXPERIMENT_REGISTRY.public)(
    'uses a four-letter short code for $key',
    (entry) => {
      expect(entry.shortCode).toMatch(/^[A-Z]{4}$/);
    },
  );

  it('uses unique short codes', () => {
    const codes = EXPERIMENT_REGISTRY.public.map((entry) => entry.shortCode);

    expect(new Set(codes).size).toBe(codes.length);
  });
});
