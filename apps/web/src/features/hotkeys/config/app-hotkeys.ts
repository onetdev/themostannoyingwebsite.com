import { defineAppHotkeys } from '@/core/keyboard';
import { shortsHotkeys } from '@/features/content/components/Shorts/hotkeys';

const META = {
  openHelp: 'hotkeys.actions.openHelp',
  focusSearch: 'hotkeys.actions.focusSearch',
  goHome: 'hotkeys.actions.goHome',
  goArticles: 'hotkeys.actions.goArticles',
  goShorts: 'hotkeys.actions.goShorts',
  goPlans: 'hotkeys.actions.goPlans',
  goDonate: 'hotkeys.actions.goDonate',
  goVirgin: 'hotkeys.actions.goVirgin',
  goContact: 'hotkeys.actions.goContact',
  goEggTower: 'hotkeys.actions.goEggTower',
  openSettings: 'hotkeys.actions.openSettings',
  goAchievements: 'hotkeys.actions.goAchievements',
  cycleTheme: 'hotkeys.actions.cycleTheme',
  openShare: 'hotkeys.actions.openShare',
} satisfies Record<string, AppTranslationKey>;

const GROUPS = {
  general: 'hotkeys.groups.general',
  search: 'hotkeys.groups.search',
  navigation: 'hotkeys.groups.navigation',
  actions: 'hotkeys.groups.actions',
} satisfies Record<string, AppTranslationKey>;

const DESCRIPTIONS = {
  openHelp: 'hotkeys.descriptions.openHelp',
  focusSearch: 'hotkeys.descriptions.focusSearch',
  goHome: 'hotkeys.descriptions.goHome',
  goArticles: 'hotkeys.descriptions.goArticles',
  goShorts: 'hotkeys.descriptions.goShorts',
  goPlans: 'hotkeys.descriptions.goPlans',
  goDonate: 'hotkeys.descriptions.goDonate',
  goVirgin: 'hotkeys.descriptions.goVirgin',
  goContact: 'hotkeys.descriptions.goContact',
  goEggTower: 'hotkeys.descriptions.goEggTower',
  openSettings: 'hotkeys.descriptions.openSettings',
  goAchievements: 'hotkeys.descriptions.goAchievements',
  cycleTheme: 'hotkeys.descriptions.cycleTheme',
  openShare: 'hotkeys.descriptions.openShare',
} satisfies Record<string, AppTranslationKey>;

const SEQUENCE_OPTIONS = { timeout: 1000 } as const;

/**
 * Every global shortcut. The help dialog is generated from this registry, so
 * adding a shortcut here is all that is needed for it to appear in the list.
 *
 * `F1`/`?` and `Mod+K`/`/` are two declarations with the same display metadata;
 * the dialog merges them into one row. This keeps the aliases working while
 * staying on the cooldown-compatible TanStack core (which predates the
 * `alternates` API).
 */
export const appHotkeys = defineAppHotkeys({
  ...shortsHotkeys.definitions,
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
  'nav.home': {
    hotkey: ['G', 'H'],
    meta: {
      name: META.goHome,
      group: GROUPS.navigation,
      description: DESCRIPTIONS.goHome,
    },
    options: SEQUENCE_OPTIONS,
  },
  'nav.articles': {
    hotkey: ['G', 'A'],
    meta: {
      name: META.goArticles,
      group: GROUPS.navigation,
      description: DESCRIPTIONS.goArticles,
    },
    options: SEQUENCE_OPTIONS,
  },
  'nav.shorts': {
    hotkey: ['G', 'S'],
    meta: {
      name: META.goShorts,
      group: GROUPS.navigation,
      description: DESCRIPTIONS.goShorts,
    },
    options: SEQUENCE_OPTIONS,
  },
  'nav.plans': {
    hotkey: ['G', 'P'],
    meta: {
      name: META.goPlans,
      group: GROUPS.navigation,
      description: DESCRIPTIONS.goPlans,
    },
    options: SEQUENCE_OPTIONS,
  },
  'nav.donate': {
    hotkey: ['G', 'D'],
    meta: {
      name: META.goDonate,
      group: GROUPS.navigation,
      description: DESCRIPTIONS.goDonate,
    },
    options: SEQUENCE_OPTIONS,
  },
  'nav.virgin': {
    hotkey: ['G', 'V'],
    meta: {
      name: META.goVirgin,
      group: GROUPS.navigation,
      description: DESCRIPTIONS.goVirgin,
    },
    options: SEQUENCE_OPTIONS,
  },
  'nav.contact': {
    hotkey: ['G', 'C'],
    meta: {
      name: META.goContact,
      group: GROUPS.navigation,
      description: DESCRIPTIONS.goContact,
    },
    options: SEQUENCE_OPTIONS,
  },
  'nav.eggTower': {
    hotkey: ['G', 'E'],
    meta: {
      name: META.goEggTower,
      group: GROUPS.navigation,
      description: DESCRIPTIONS.goEggTower,
    },
    options: SEQUENCE_OPTIONS,
  },
  'settings.open': {
    hotkey: 'Mod+,',
    meta: {
      name: META.openSettings,
      group: GROUPS.navigation,
      description: DESCRIPTIONS.openSettings,
    },
  },
  'settings.open.alt': {
    hotkey: ['G', ','],
    meta: {
      name: META.openSettings,
      group: GROUPS.navigation,
      description: DESCRIPTIONS.openSettings,
    },
    options: SEQUENCE_OPTIONS,
  },
  'nav.achievements': {
    hotkey: 'Shift+A',
    meta: {
      name: META.goAchievements,
      group: GROUPS.actions,
      description: DESCRIPTIONS.goAchievements,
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

declare module '@tanstack/react-hotkeys' {
  interface Register {
    appHotkeys: typeof appHotkeys;
  }
}
