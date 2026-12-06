import type { AppHotkeyDeclaration } from '@/core/keyboard';

const GROUPS = {
  actions: 'hotkeys.groups.actions',
  navigation: 'hotkeys.groups.navigation',
} satisfies Record<string, AppTranslationKey>;

const META = {
  goHome: 'common.hotkeys.goHome',
  goArticles: 'common.hotkeys.goArticles',
  goShorts: 'common.hotkeys.goShorts',
  goPlans: 'common.hotkeys.goPlans',
  goDonate: 'common.hotkeys.goDonate',
  goVirgin: 'common.hotkeys.goVirgin',
  goContact: 'common.hotkeys.goContact',
  goEggTower: 'common.hotkeys.goEggTower',
  openSettings: 'common.hotkeys.openSettings',
  goAchievements: 'common.hotkeys.goAchievements',
} satisfies Record<string, AppTranslationKey>;

const DESCRIPTIONS = {
  goHome: 'common.hotkeys.descriptions.goHome',
  goArticles: 'common.hotkeys.descriptions.goArticles',
  goShorts: 'common.hotkeys.descriptions.goShorts',
  goPlans: 'common.hotkeys.descriptions.goPlans',
  goDonate: 'common.hotkeys.descriptions.goDonate',
  goVirgin: 'common.hotkeys.descriptions.goVirgin',
  goContact: 'common.hotkeys.descriptions.goContact',
  goEggTower: 'common.hotkeys.descriptions.goEggTower',
  openSettings: 'common.hotkeys.descriptions.openSettings',
  goAchievements: 'common.hotkeys.descriptions.goAchievements',
} satisfies Record<string, AppTranslationKey>;

const SEQUENCE_OPTIONS = { timeout: 1000 } as const;

/**
 * App-level route navigation definitions. The paths mirror
 * `src/app/navigation.ts`; the bindings live in `navigation-bindings.tsx` so
 * the registry can import this module without pulling in the router.
 */
export const navigationHotkeyDefinitions = {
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
} as const satisfies Record<string, AppHotkeyDeclaration>;
