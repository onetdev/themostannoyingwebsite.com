import { defineExperiments } from '@/platform/experiments/facade';

/**
 * Editorial experiments: reading friction owned by this feature.
 */
export const editorialExperiments = defineExperiments({
  contentPaywall: {
    category: 'popupsAndOverlays',
    exposure: 'public',
    defaultEnabled: true,
    order: 40,
    labelKey: 'editorial.experiments.contentPaywall.label',
    hintKey: 'editorial.experiments.contentPaywall.hint',
    shortCode: 'PAYW',
  },
});
