import {
  type ExperimentPreferencesState,
  PUBLIC_EXPERIMENT_KEYS,
} from '@/stores/experiment-preferences';

const flags: ExperimentPreferencesState['flags'] = {
  'pageTitle.inactiveArrayPaged': false,
  'pageTitle.inactiveMarquee': false,
  'pageTitle.randomGlitch': false,
  'promotions.detectAdblocker': false,
  'promotions.flaps': false,
  'promotions.oneByOne': false,
  achievementNotifications: false,
  clipboardMarker: false,
  contentPaywall: false,
  deadPixel: false,
  disableContextMenu: false,
  exitPrompt: false,
  historySpam: false,
  mockChat: false,
  newsletterModal: false,
  notifications: false,
  possessedCursor: false,
  ratingDialog: false,
  screensaver: false,
  searchDelay: false,
  stickyVideo: false,
  wheelOfFortune: false,
};

export const allDisabledExperimentPreferencesState: ExperimentPreferencesState =
  {
    flags,
    publicLevel: {
      current: 0,
      max: PUBLIC_EXPERIMENT_KEYS.length,
    },
    screensaver: {
      timeoutSeconds: 30,
      variant: 'bouncingLogo',
    },
  };
