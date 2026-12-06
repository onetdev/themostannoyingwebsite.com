import type { AppHotkeyDeclaration } from '@/core/keyboard';

export const shareHotkeyDefinitions = {
  'share.open': {
    hotkey: 'Shift+S',
    meta: {
      name: 'hotkeys.actions.openShare',
      group: 'hotkeys.groups.actions',
      description: 'hotkeys.descriptions.openShare',
    },
  },
} as const satisfies Record<string, AppHotkeyDeclaration>;
