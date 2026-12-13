import { defineExperiments } from '@/platform/experiments/facade';

/**
 * Search experiments: search friction owned by this feature.
 */
export const searchExperiments = defineExperiments({
  searchDelay: {
    category: 'interactionSabotage',
    exposure: 'public',
    defaultEnabled: true,
    order: 30,
    labelKey: 'search.experiments.searchDelay.label',
    hintKey: 'search.experiments.searchDelay.hint',
    shortCode: 'SRCH',
  },
});
