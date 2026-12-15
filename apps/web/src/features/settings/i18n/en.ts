export default {
  experience: {
    title: 'Experience',
    description: 'The optional annoyances are yours to tune.',
    manage: 'Manage experiments',
  },
  account: {
    title: 'Your data',
    description: 'The personal details we definitely have about you.',
    displayName: 'Display name',
    email: 'Email address',
    password: 'Password',
    displayNamePlaceholder: 'Jane Doe',
    emailPlaceholder: 'jane@example.com',
    passwordPlaceholder: '••••••••••',
    lockedTitle: 'You must be logged in to edit your data.',
    lockedAction: 'Go to login',
  },
  userPreferences: {
    title: 'Preferences',
    appearance: 'Language & appearance',
    content: 'Content',
    sound: 'Sound',
    keyboard: 'Keyboard shortcuts',
    motion: 'Motion',
    theme: 'Theme',
    reducedMotion: 'Reduced motion',
    reducedMotionValueOn: 'On (device)',
    reducedMotionValueOff: 'Off (device)',
    reducedMotionHelp:
      'Follows your device and browser settings. Change it there; you might need to reload the page.',
    enableSound: 'Enable sound',
    adultFilter: 'Filter adult content',
    viewShortcuts: 'View all shortcuts',
  },
  privacy: {
    title: 'Privacy & data',
    description:
      'What lives in this browser, and what the browser keeps to itself.',
    localData: {
      title: 'Stored on this device',
      description:
        'Your preferences, experiment choices, achievements, and progress are stored only in this browser. Nothing is tied to an account.',
      clear: 'Clear local data',
      confirmTitle: 'Clear all local data?',
      confirmDescription:
        'This removes your preferences, experiment choices, achievements, and progress stored in this browser. Browser permissions are not changed. This cannot be undone.',
      confirmAction: 'Clear everything',
    },
    browser: {
      title: 'Browser permissions',
      description:
        "Browser permissions are managed by your browser. You can change them in your browser's site settings.",
      notification: 'Notification permission',
      location: 'Location permission',
    },
  },
  sessionDiagnostics: {
    title: 'Session diagnostics',
    description: 'Debug information for this browser session.',
    disclaimer:
      'Refreshing the page resets these values. Behind the scenes, they also shape what happens and how.',
    startedAgo: 'Session started',
    visibilitySeconds: 'Time spent in focus',
    isDocumentVisible: 'Currently in focus',
    navigationCount: 'Navigation count',
    userActivation: 'Initial user action',
    lastActivation: 'Last user activity',
    flaimSurveyResult: 'Flaim survey result',
    adblockerSuspected: 'Adblocker suspected',
    adblockerNotDetected: 'Adblocker not detected',
  },
  nonNegotiable: {
    title: "What you can't turn off",
    description:
      'Some annoyances are load-bearing. These stay on, whatever the other switches say.',
    items: {
      captchaChallenges: 'Mandatory captcha challenges',
      dilf: "Donut I'd like to feast on",
      donationBegBanner: 'Monthly donation beg banner',
      fakeAiSubscription: 'Fake AI subscription plans',
      fakeComments: 'Fake comments',
      fakePurchaseNotifications: 'Fake purchase notifications',
      fakeUrgencyCountdowns: 'Fake urgency countdowns',
      flaimYourPhone: 'Flaim your phone',
      impossibleLogin: 'Impossible login',
      impossiblePasswordReminder: 'Impossible password reminder',
      impossibleSignup: 'Impossible signup',
      madeUpNewsletter: 'Made up premium newsletter promo',
      unreasonableContent: 'Unreasonable content',
    },
  },
};
