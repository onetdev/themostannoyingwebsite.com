import { defineExperiments } from '@/platform/experiments/facade';

/**
 * Support experiments: the fake help and feedback surfaces owned by this
 * feature.
 */
export const supportExperiments = defineExperiments({
  mockChat: {
    category: 'popupsAndOverlays',
    exposure: 'public',
    defaultEnabled: true,
    order: 60,
    labelKey: 'support.experiments.mockChat.label',
    hintKey: 'support.experiments.mockChat.hint',
    shortCode: 'CHAT',
  },
  ratingDialog: {
    category: 'popupsAndOverlays',
    exposure: 'public',
    defaultEnabled: true,
    order: 70,
    labelKey: 'support.experiments.ratingDialog.label',
    hintKey: 'support.experiments.ratingDialog.hint',
    shortCode: 'RATE',
  },
});
