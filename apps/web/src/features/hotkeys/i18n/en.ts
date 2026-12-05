export default {
  title: 'Keyboard shortcuts',
  description:
    'Move around without the mouse. A rare moment of usability on this website.',
  trigger: 'Keyboard shortcuts',
  close: 'Close',
  groups: {
    general: 'General',
    search: 'Search',
    navigation: 'Navigation',
    actions: 'Actions',
  },
  actions: {
    openHelp: 'Open this shortcut list',
    focusSearch: 'Focus search',
    goHome: 'Go to home',
    goArticles: 'Go to articles',
    goShorts: 'Go to shorts',
    goPlans: 'Go to plans',
    goDonate: 'Go to donate',
    goVirgin: 'Open virgin mode',
    goAchievements: 'Open achievements',
    cycleTheme: 'Cycle color theme',
    openShare: 'Share this page',
  },
  descriptions: {
    openHelp: 'Opens this list from anywhere on the public site.',
    focusSearch: 'On small screens this opens the search page first.',
    goHome: 'Press G, then H.',
    goArticles: 'Press G, then A.',
    goShorts: 'Press G, then S.',
    goPlans: 'Press G, then P.',
    goDonate: 'Press G, then D.',
    goVirgin: 'Turns off every annoying experience. Yes, really.',
    goAchievements: 'Opens the trophy cabinet.',
    cycleTheme: 'Cycles between system, light, and dark.',
    openShare: 'Opens the share dialog for the current page.',
  },
  keys: {
    or: 'or',
    thenSeparator: 'then',
  },
  platform: {
    label: 'Key labels',
    auto: 'Auto',
    mac: 'macOS',
    windows: 'Windows',
    linux: 'Linux',
  },
  settings: {
    enabled: 'Enable keyboard shortcuts',
    enabledHint:
      'Turn every global shortcut on or off. The footer link still opens this dialog.',
    suspendCharacterKeys: 'Suspend single-key shortcuts',
    suspendCharacterKeysHint:
      'Keeps shortcuts that need a modifier, like F1 and the search shortcut, while ignoring single-key shortcuts. Useful for speech input or accidental key presses.',
  },
  status: {
    suspended: 'Suspended',
    disabled: 'Disabled',
  },
};
