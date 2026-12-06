import { defineAppHotkeys } from '@/core/keyboard';

const META = {
  openHelp: 'hotkeys.actions.openHelp',
  focusSearch: 'hotkeys.actions.focusSearch',
  cycleTheme: 'hotkeys.actions.cycleTheme',
  openShare: 'hotkeys.actions.openShare',
} satisfies Record<string, AppTranslationKey>;

const GROUPS = {
  general: 'hotkeys.groups.general',
  search: 'hotkeys.groups.search',
  actions: 'hotkeys.groups.actions',
} satisfies Record<string, AppTranslationKey>;

const DESCRIPTIONS = {
  openHelp: 'hotkeys.descriptions.openHelp',
  focusSearch: 'hotkeys.descriptions.focusSearch',
  cycleTheme: 'hotkeys.descriptions.cycleTheme',
  openShare: 'hotkeys.descriptions.openShare',
} satisfies Record<string, AppTranslationKey>;

/**
 * Core global actions owned by the hotkeys feature. Route navigation and
 * contextual actions live in their own contributions under the app
 * composition root.
 */
export const appHotkeys = defineAppHotkeys({
  'help.open': {
    hotkey: 'F1',
    meta: {
      name: META.openHelp,
      group: GROUPS.general,
      description: DESCRIPTIONS.openHelp,
    },
  },
  'help.open.alt': {
    hotkey: '?',
    meta: {
      name: META.openHelp,
      group: GROUPS.general,
      description: DESCRIPTIONS.openHelp,
    },
  },
  'search.focus': {
    hotkey: 'Mod+K',
    meta: {
      name: META.focusSearch,
      group: GROUPS.search,
      description: DESCRIPTIONS.focusSearch,
    },
  },
  'search.focus.alt': {
    hotkey: '/',
    meta: {
      name: META.focusSearch,
      group: GROUPS.search,
      description: DESCRIPTIONS.focusSearch,
    },
  },
  'theme.cycle': {
    hotkey: 'Shift+T',
    meta: {
      name: META.cycleTheme,
      group: GROUPS.actions,
      description: DESCRIPTIONS.cycleTheme,
    },
  },
  'share.open': {
    hotkey: 'Shift+S',
    meta: {
      name: META.openShare,
      group: GROUPS.actions,
      description: DESCRIPTIONS.openShare,
    },
  },
});

export type AppHotkeyId = keyof typeof appHotkeys;
