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
    video: 'Video player',
  },
  actions: {
    openHelp: 'Open this shortcut list',
  },
  descriptions: {
    openHelp: 'Opens this list from any public page.',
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
      'Turn every global shortcut on or off. The footer trigger still opens the shortcut list.',
    suspendCharacterKeys: 'Suspend single-key shortcuts',
    suspendCharacterKeysHint:
      'Keeps modifier and function-key shortcuts, like F1 and the search shortcut, while ignoring single-key shortcuts. Useful for speech input or accidental key presses.',
    hideUnavailable: 'Hide unavailable shortcuts',
    hideUnavailableHint:
      'Only lists shortcuts that currently work. Turn this off to see suspended and disabled shortcuts too.',
  },
  status: {
    suspended: 'Suspended',
    disabled: 'Disabled',
  },
  notices: {
    exclusiveScope:
      'Some shortcuts are paused while another surface owns the keyboard.',
    noAvailable: 'No shortcuts are available right now.',
  },
};
