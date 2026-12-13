/**
 * Categories own the colour coding, grouping and ordering shared by every
 * experiment surface. The order here is the order used by the home wall and
 * the settings page, and each label key is typed against the message bundle.
 */
export const EXPERIMENT_CATEGORIES = [
  {
    id: 'visualChaos',
    labelKey: 'experiments.categories.visualChaos',
  },
  {
    id: 'interactionSabotage',
    labelKey: 'experiments.categories.interactionSabotage',
  },
  {
    id: 'popupsAndOverlays',
    labelKey: 'experiments.categories.popupsAndOverlays',
  },
  {
    id: 'browserHijacking',
    labelKey: 'experiments.categories.browserHijacking',
  },
] as const;

export type ExperimentCategoryDescriptor =
  (typeof EXPERIMENT_CATEGORIES)[number];

export type ExperimentCategory = ExperimentCategoryDescriptor['id'];

const EXPERIMENT_CATEGORY_BY_ID: ReadonlyMap<
  ExperimentCategory,
  ExperimentCategoryDescriptor
> = new Map(
  EXPERIMENT_CATEGORIES.map((category) => [category.id, category] as const),
);

export function getExperimentCategory(
  id: ExperimentCategory,
): ExperimentCategoryDescriptor {
  const category = EXPERIMENT_CATEGORY_BY_ID.get(id);

  if (!category) {
    throw new Error(`Unknown experiment category "${id}"`);
  }

  return category;
}

type ExperimentBase = {
  category: ExperimentCategory;
  defaultEnabled: boolean;
  /** Ascending order inside a category, shared across feature contributions. */
  order: number;
};

/**
 * An experiment the visitor can see and toggle. `labelKey` and `hintKey` point
 * at the owning feature's i18n namespace.
 */
export type PublicExperimentDefinition = ExperimentBase & {
  exposure: 'public';
  labelKey: AppTranslationKey;
  hintKey: AppTranslationKey;
  /**
   * Short code rendered inside the home experiment cell. Must match
   * `/^[A-Z]{4}$/` and be unique; the registry rejects invalid codes at load.
   */
  shortCode: string;
};

/**
 * An experiment that still needs a persisted flag and a default, but must not
 * appear on the wall or in the settings list (e.g. alternative title modes
 * selected by another experiment).
 */
export type InternalExperimentDefinition = ExperimentBase & {
  exposure: 'internal';
};

export type ExperimentDefinition =
  | PublicExperimentDefinition
  | InternalExperimentDefinition;

/**
 * Declares one feature's experiment definitions. The registry object key is the
 * owner, so the fragment never repeats it. The helper keeps the literal keys
 * for the registry's key union.
 */
export function defineExperiments<
  const Definitions extends Record<string, ExperimentDefinition>,
>(definitions: Definitions): Definitions {
  return definitions;
}
