import { defineExperiments } from '@/core/experiments/facade';

/**
 * Content experiments: reading and search friction owned by this feature.
 */
export const contentExperiments = defineExperiments('content', {
  searchDelay: {
    category: 'uiSabotage',
    exposure: 'public',
    defaultEnabled: true,
    order: 30,
    labelKey: 'content.experiments.items.searchDelay.label',
    hintKey: 'content.experiments.items.searchDelay.hint',
    shortCode: 'SRCH',
  },
  contentPaywall: {
    category: 'interruptions',
    exposure: 'public',
    defaultEnabled: true,
    order: 40,
    labelKey: 'content.experiments.items.contentPaywall.label',
    hintKey: 'content.experiments.items.contentPaywall.hint',
    shortCode: 'PAYW',
  },
});
