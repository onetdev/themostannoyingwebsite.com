import type { AppHotkeyDeclaration } from '@/platform/keyboard';

const SEARCH_GROUP = 'hotkeys.groups.search';

export const searchHotkeyDefinitions = {
  'search.focus': {
    hotkey: 'Mod+K',
    meta: {
      name: 'search.hotkeys.focusSearch',
      group: SEARCH_GROUP,
      description: 'search.hotkeys.focusSearchDescription',
    },
  },
  'search.focus.alt': {
    hotkey: '/',
    meta: {
      name: 'search.hotkeys.focusSearch',
      group: SEARCH_GROUP,
      description: 'search.hotkeys.focusSearchDescription',
    },
  },
} as const satisfies Record<string, AppHotkeyDeclaration>;
