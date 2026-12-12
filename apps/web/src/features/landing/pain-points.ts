import {
  EXPERIMENT_CATEGORIES,
  EXPERIMENT_REGISTRY,
  type ExperimentCategory,
  type ExperimentKey,
} from '@/core/experiments';

/**
 * Categories match the groups used by the Settings page. The shared catalog in
 * `core/experiments` keeps the wall and the settings toggles aligned.
 */
export const PAIN_POINT_CATEGORIES = EXPERIMENT_CATEGORIES;

export type PainPointCategory = ExperimentCategory;

export type PainPointCatalogItem = {
  /** Flag key in the pain preferences store. */
  key: ExperimentKey;
  category: ExperimentCategory;
  labelKey: AppTranslationKey;
  hintKey: AppTranslationKey;
  /** Short mono code rendered inside the experiment cell. */
  shortKey: AppTranslationKey;
};

/**
 * Projection of the public experiments for the wall. Ordering comes from the
 * registry (category order, then per-experiment order).
 */
export const PAIN_POINT_CATALOG: readonly PainPointCatalogItem[] =
  EXPERIMENT_REGISTRY.public.map(({ key, definition }) => ({
    key,
    category: definition.category,
    labelKey: definition.labelKey,
    hintKey: definition.hintKey,
    shortKey: definition.shortKey,
  }));

/**
 * Category colour edges. These use the existing semantic status tokens so the
 * wall follows the active theme without adding new palette variables.
 */
export const PAIN_POINT_CATEGORY_CLASSES: Record<PainPointCategory, string> = {
  visualChaos: 'bg-tertiary',
  uiSabotage: 'bg-primary-alt',
  interruptions: 'bg-warning',
  browserHijacking: 'bg-error',
};

/**
 * Full-cell treatment used while an experiment is active. The fill is painted
 * by the cell's `::before` layer (inset by the border width) so the translucent
 * border composites over the neutral card surface instead of the category
 * colour. Keeping the foreground token paired with each background keeps
 * labels readable.
 */
export const PAIN_POINT_ACTIVE_CLASSES: Record<PainPointCategory, string> = {
  visualChaos: 'text-tertiary-foreground before:bg-tertiary',
  uiSabotage: 'text-primary-foreground before:bg-primary-alt',
  interruptions: 'text-warning-foreground before:bg-warning',
  browserHijacking: 'text-error-foreground before:bg-error',
};
