import { defineExperiments } from '@/platform/experiments/facade';

/**
 * Content experiments: reading and search friction owned by this feature.
 */
export const contentExperiments = defineExperiments({
  searchDelay: {
    category: 'interactionSabotage',
    exposure: 'public',
    defaultEnabled: true,
    order: 30,
    labelKey: 'content.experiments.searchDelay.label',
    hintKey: 'content.experiments.searchDelay.hint',
    shortCode: 'SRCH',
  },
  contentPaywall: {
    category: 'popupsAndOverlays',
    exposure: 'public',
    defaultEnabled: true,
    order: 40,
    labelKey: 'content.experiments.contentPaywall.label',
    hintKey: 'content.experiments.contentPaywall.hint',
    shortCode: 'PAYW',
  },
});
