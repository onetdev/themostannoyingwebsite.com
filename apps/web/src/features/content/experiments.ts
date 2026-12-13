import { defineExperiments } from '@/core/experiments/facade';

/**
 * Content experiments: reading and search friction owned by this feature.
 */
export const contentExperiments = defineExperiments({
  searchDelay: {
    category: 'uiSabotage',
    exposure: 'public',
    defaultEnabled: true,
    order: 30,
    labelKey: 'content.experiments.searchDelay.label',
    hintKey: 'content.experiments.searchDelay.hint',
    shortCode: 'SRCH',
  },
  contentPaywall: {
    category: 'interruptions',
    exposure: 'public',
    defaultEnabled: true,
    order: 40,
    labelKey: 'content.experiments.contentPaywall.label',
    hintKey: 'content.experiments.contentPaywall.hint',
    shortCode: 'PAYW',
  },
});
