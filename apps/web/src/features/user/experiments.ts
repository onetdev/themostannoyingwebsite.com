import { defineExperiments } from '@/core/experiments/facade';

/**
 * User experiments: browser-level nudges owned by the user feature.
 */
export const userExperiments = defineExperiments({
  notifications: {
    category: 'browserHijacking',
    exposure: 'public',
    defaultEnabled: false,
    order: 40,
    labelKey: 'user.experiments.items.notifications.label',
    hintKey: 'user.experiments.items.notifications.hint',
    shortCode: 'NOTF',
  },
});
