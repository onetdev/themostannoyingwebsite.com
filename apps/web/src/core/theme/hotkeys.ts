import type { AppHotkeyDeclaration } from '@/core/keyboard';

export const themeHotkeyDefinitions = {
  'theme.cycle': {
    hotkey: 'Shift+T',
    meta: {
      name: 'hotkeys.actions.cycleTheme',
      group: 'hotkeys.groups.actions',
      description: 'hotkeys.descriptions.cycleTheme',
    },
  },
} as const satisfies Record<string, AppHotkeyDeclaration>;
