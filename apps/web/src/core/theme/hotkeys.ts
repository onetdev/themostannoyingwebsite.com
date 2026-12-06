import type { AppHotkeyDeclaration } from '@/core/keyboard';

export const themeHotkeyDefinitions = {
  'theme.cycle': {
    hotkey: 'Shift+T',
    meta: {
      name: 'common.hotkeys.cycleTheme',
      group: 'hotkeys.groups.actions',
      description: 'common.hotkeys.descriptions.cycleTheme',
    },
  },
} as const satisfies Record<string, AppHotkeyDeclaration>;
