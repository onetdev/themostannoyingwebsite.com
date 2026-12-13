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

  return entry.definition.category;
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
      EXPERIMENT_REGISTRY.public.every(
        (entry) => entry.definition.exposure === 'public',
      ),
    ).toBe(true);
    expect(
      EXPERIMENT_REGISTRY.internal.some(
        (entry) => entry.definition.exposure === 'public',
      ),
    ).toBe(false);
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
          (category) => category.id === a.definition.category,
        ) -
        EXPERIMENT_CATEGORIES.findIndex(
          (category) => category.id === b.definition.category,
        );

      return categoryDelta !== 0
        ? categoryDelta
        : a.definition.order - b.definition.order;
    });

    expect(EXPERIMENT_REGISTRY.all.map(({ key }) => key)).toEqual(
      expected.map(({ key }) => key),
    );
  });

  it('keeps the documented category membership', () => {
    expect(categoryOf('historySpam')).toBe('browserHijacking');
    expect(categoryOf('exitPrompt')).toBe('browserHijacking');
    expect(categoryOf('promotions.oneByOne')).toBe('interruptions');
  });

  it('uses a unique order inside each category', () => {
    for (const category of EXPERIMENT_CATEGORIES) {
      const orders = EXPERIMENT_REGISTRY.public
        .filter((entry) => entry.definition.category === category.id)
        .map((entry) => entry.definition.order);

      expect(new Set(orders).size).toBe(orders.length);
    }
  });

  it('exposes typed category descriptors', () => {
    expect(getExperimentCategory('uiSabotage').labelKey).toBe(
      'experiments.categories.uiSabotage',
    );
    expect(() => getExperimentCategory('nope' as ExperimentCategory)).toThrow(
      'Unknown experiment category "nope"',
    );
  });

  it.each(EXPERIMENT_CATEGORIES)('resolves the label for $id', (category) => {
    expect(typeof resolveMessage(category.labelKey)).toBe('string');
  });

  it.each(EXPERIMENT_REGISTRY.public)(
    'resolves the copy for $key',
    ({ definition }) => {
      expect(typeof resolveMessage(definition.labelKey)).toBe('string');
      expect(typeof resolveMessage(definition.hintKey)).toBe('string');
    },
  );

  it.each(EXPERIMENT_REGISTRY.public)(
    'uses a four-letter short code for $key',
    ({ definition }) => {
      expect(definition.shortCode).toMatch(/^[A-Z]{4}$/);
    },
  );

  it('uses unique short codes', () => {
    const codes = EXPERIMENT_REGISTRY.public.map(
      ({ definition }) => definition.shortCode,
    );

    expect(new Set(codes).size).toBe(codes.length);
  });
});
