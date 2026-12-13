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
    id: 'uiSabotage',
    labelKey: 'experiments.categories.uiSabotage',
  },
  {
    id: 'interruptions',
    labelKey: 'experiments.categories.interruptions',
  },
  {
    id: 'browserHijacking',
    labelKey: 'experiments.categories.browserHijacking',
  },
] as const;

export type ExperimentCategoryDescriptor =
  (typeof EXPERIMENT_CATEGORIES)[number];

export type ExperimentCategory = ExperimentCategoryDescriptor['id'];

export const EXPERIMENT_CATEGORY_BY_ID: ReadonlyMap<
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
   * `/^[A-Z]{4}$/` and be unique; the registry tests enforce both.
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

export type ExperimentContribution<
  Id extends string = string,
  Definitions extends Record<string, ExperimentDefinition> = Record<
    string,
    ExperimentDefinition
  >,
> = {
  id: Id;
  definitions: Definitions;
};

/**
 * Declares one feature's experiment contribution. The helper keeps the literal
 * keys and the owner id so the registry can derive the full key union.
 */
export function defineExperiments<
  const Id extends string,
  const Definitions extends Record<string, ExperimentDefinition>,
>(id: Id, definitions: Definitions): ExperimentContribution<Id, Definitions> {
  return { id, definitions };
}
