export default {
  userPreferences: {
    title: 'Preferences',
    colorScheme: 'Theme / Color scheme',
    theme: 'Theme',
    reducedMotion: 'Reduced motion',
    reducedMotionHelp:
      'Can be changed in your OS/Browser settings, you might need to reload the page after changing it.',
    enableSound: 'Sound',
    adultFilter: 'Filter adult contents',
  },
  userGrants: {
    title: 'Consent and permissions',
    permissionDisclaimer:
      "Browser permissions are managed by your browser; you can change them in your browser's site settings.",
    essentialCookies: 'Essential cookies and storage (always on)',
    notificationPermission: 'Notification permission',
    locationPermission: 'Location permission',
  },
  experiments: {
    items: {
      notifications: {
        label: 'Notifications',
        hint: 'Asks for notification permissions and shows fake notifications.',
        short: 'NTF',
      },
    },
  },
  mandatoryExperienceFlags: {
    title: 'Mandatory experience',
    dilf: "Donut I'd like to feast on",
    fakeAiSubscription: 'Fake AI subscription plans',
    fakeComments: 'Fake comments',
    flaimYourPhone: 'Flaim your phone',
    impossibleLogin: 'Impossible login',
    impossiblePasswordReminder: 'Impossible password reminder',
    impossibleSignup: 'Impossible signup',
    madeUpNewsletter: 'Made up premium newsletter promo',
    unreasonableContent: 'Unreasonable content',
  },
  runtimeInfo: {
    title: 'About this session',
    disclaimer:
      'Information listed below serves as debug information for the current browser session (if you refresh the page, everything will reset). Behind the scenes these valeus also have huge impact on what and how happens.',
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
  myProfile: {
    notSupposedToBeHere: 'Hmm, you are not supposed to be here 😡',
  },
  notification: {
    modal: {
      title: 'Oh no, where is the notification permission!?!',
      description:
        "We would like to send you notifications sometimes. You can give notification permission to this website from your browser's settings. Could you? 🙏🥺🙏",
    },
  },
  painPreferences: {
    levelSettings: {
      clamps: {
        from_0: 'Innocent',
        from_10: "It's a bit odd, innit?",
        from_20: 'Mildly annoying',
        from_30: 'A wee bit cursed',
        from_40: 'Unsettling in a very specific way',
        from_50: 'Just the right amount',
        from_60: 'Higher-than-average tolerance',
        from_70: 'Stepping in dog excrement barefoot',
        from_80: 'Borderline masochistic',
        from_90: 'Nightmares? Subscribed.',
        from_100: 'Max Pain',
      },
    },
  },
};
