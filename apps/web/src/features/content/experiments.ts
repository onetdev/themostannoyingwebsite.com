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
    shortKey: 'content.experiments.items.searchDelay.short',
  },
  contentPaywall: {
    category: 'interruptions',
    exposure: 'public',
    defaultEnabled: true,
    order: 40,
    labelKey: 'content.experiments.items.contentPaywall.label',
    hintKey: 'content.experiments.items.contentPaywall.hint',
    shortKey: 'content.experiments.items.contentPaywall.short',
  },
});
