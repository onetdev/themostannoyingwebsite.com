import { defineExperiments } from '@/core/experiments/facade';

/**
 * Achievement experiments: the unlock toast owned by this feature.
 */
export const achievementExperiments = defineExperiments('achievements', {
  achievementNotifications: {
    category: 'browserHijacking',
    exposure: 'public',
    defaultEnabled: false,
    order: 50,
    labelKey: 'achievements.experiments.items.achievementNotifications.label',
    hintKey: 'achievements.experiments.items.achievementNotifications.hint',
    shortKey: 'achievements.experiments.items.achievementNotifications.short',
  },
});
