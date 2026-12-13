import type { AppHotkeyDeclaration } from '@/platform/keyboard';

const SEARCH_GROUP = 'hotkeys.groups.search';

export const searchHotkeyDefinitions = {
  'search.focus': {
    hotkey: 'Mod+K',
    meta: {
      name: 'content.hotkeys.focusSearch',
      group: SEARCH_GROUP,
      description: 'content.hotkeys.focusSearchDescription',
    },
  },
  'search.focus.alt': {
    hotkey: '/',
    meta: {
      name: 'content.hotkeys.focusSearch',
      group: SEARCH_GROUP,
      description: 'content.hotkeys.focusSearchDescription',
    },
  },
} as const satisfies Record<string, AppHotkeyDeclaration>;
