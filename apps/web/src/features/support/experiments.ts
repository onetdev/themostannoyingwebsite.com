import { defineExperiments } from '@/core/experiments/facade';

/**
 * Support experiments: the fake help and feedback surfaces owned by this
 * feature.
 */
export const supportExperiments = defineExperiments('support', {
  mockChat: {
    category: 'interruptions',
    exposure: 'public',
    defaultEnabled: true,
    order: 60,
    labelKey: 'support.experiments.items.mockChat.label',
    hintKey: 'support.experiments.items.mockChat.hint',
    shortKey: 'support.experiments.items.mockChat.short',
  },
  ratingDialog: {
    category: 'interruptions',
    exposure: 'public',
    defaultEnabled: true,
    order: 70,
    labelKey: 'support.experiments.items.ratingDialog.label',
    hintKey: 'support.experiments.items.ratingDialog.hint',
    shortKey: 'support.experiments.items.ratingDialog.short',
  },
});
