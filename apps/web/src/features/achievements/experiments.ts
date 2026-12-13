import { defineExperiments } from '@/platform/experiments/facade';

/**
 * Achievement experiments: the unlock toast owned by this feature.
 */
export const achievementExperiments = defineExperiments({
  achievementNotifications: {
    category: 'browserHijacking',
    exposure: 'public',
    defaultEnabled: false,
    order: 50,
    labelKey: 'achievements.experiments.achievementNotifications.label',
    hintKey: 'achievements.experiments.achievementNotifications.hint',
    shortCode: 'ACHV',
  },
});
