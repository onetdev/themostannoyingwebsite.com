import type { AppHotkeyDeclaration } from '@/core/keyboard';

const SEARCH_GROUP = 'hotkeys.groups.search';

export const searchHotkeyDefinitions = {
  'search.focus': {
    hotkey: 'Mod+K',
    meta: {
      name: 'hotkeys.actions.focusSearch',
      group: SEARCH_GROUP,
      description: 'hotkeys.descriptions.focusSearch',
    },
  },
  'search.focus.alt': {
    hotkey: '/',
    meta: {
      name: 'hotkeys.actions.focusSearch',
      group: SEARCH_GROUP,
      description: 'hotkeys.descriptions.focusSearch',
    },
  },
} as const satisfies Record<string, AppHotkeyDeclaration>;
