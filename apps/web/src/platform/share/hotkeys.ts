import type { AppHotkeyDeclaration } from '@/platform/keyboard';

export const shareHotkeyDefinitions = {
  'share.open': {
    hotkey: 'Shift+S',
    meta: {
      name: 'common.hotkeys.openShare',
      group: 'hotkeys.groups.actions',
      description: 'common.hotkeys.descriptions.openShare',
    },
  },
} as const satisfies Record<string, AppHotkeyDeclaration>;
