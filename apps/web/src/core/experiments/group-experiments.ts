import {
  EXPERIMENT_CATEGORIES,
  type ExperimentCategoryDescriptor,
} from './facade';
import type { PublicExperimentEntry } from './registry';

export type ExperimentCategoryGroup = {
  category: ExperimentCategoryDescriptor;
  items: PublicExperimentEntry[];
};

/**
 * Groups the public experiments in the canonical category order. The registry
 * already sorts each category by `order`, so filtering preserves the intended
 * display order inside a group.
 */
export function groupExperimentsByCategory(
  experiments: readonly PublicExperimentEntry[],
): ExperimentCategoryGroup[] {
  return EXPERIMENT_CATEGORIES.map((category) => ({
    category,
    items: experiments.filter(
      (entry) => entry.definition.category === category.id,
    ),
  })).filter((group) => group.items.length > 0);
}
