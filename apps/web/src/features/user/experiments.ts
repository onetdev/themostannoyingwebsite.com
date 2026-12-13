import { defineExperiments } from '@/platform/experiments/facade';

/**
 * User experiments: browser-level nudges owned by the user feature.
 */
export const userExperiments = defineExperiments({
  notifications: {
    category: 'browserHijacking',
    exposure: 'public',
    defaultEnabled: false,
    order: 40,
    labelKey: 'user.experiments.notifications.label',
    hintKey: 'user.experiments.notifications.hint',
    shortCode: 'NOTF',
  },
});
