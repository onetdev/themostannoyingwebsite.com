import en from '@/i18n/messages/en';
import {
  EXPERIMENT_CATEGORIES,
  type ExperimentCategory,
  getExperimentCategory,
} from './facade';
import {
  EXPERIMENT_REGISTRY,
  type ExperimentKey,
  getExperiment,
  isPublicExperiment,
} from './registry';

function resolveMessage(path: string): unknown {
  return path.split('.').reduce<unknown>((value, part) => {
    if (typeof value !== 'object' || value === null) {
      return undefined;
    }

    return (value as Record<string, unknown>)[part];
  }, en);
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
    expect(EXPERIMENT_REGISTRY.public.every(isPublicExperiment)).toBe(true);
    expect(EXPERIMENT_REGISTRY.internal.some(isPublicExperiment)).toBe(false);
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
    expect(getExperiment('historySpam').definition.category).toBe(
      'browserHijacking',
    );
    expect(getExperiment('exitPrompt').definition.category).toBe(
      'browserHijacking',
    );
    expect(getExperiment('promotions.oneByOne').definition.category).toBe(
      'interruptions',
    );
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

  it('looks entries up by key and fails loudly for unknown keys', () => {
    const entry = EXPERIMENT_REGISTRY.public[0];

    expect(getExperiment(entry.key)).toBe(entry);
    expect(() => getExperiment('nope' as ExperimentKey)).toThrow(
      'Unknown experiment key "nope"',
    );
  });
});
