import type { AppHotkeyDeclaration } from '@/platform/keyboard';

const GENERAL_GROUP = 'hotkeys.groups.general';

export const helpHotkeyDefinitions = {
  'help.open': {
    hotkey: 'F1',
    meta: {
      name: 'hotkeys.actions.openHelp',
      group: GENERAL_GROUP,
      description: 'hotkeys.descriptions.openHelp',
    },
  },
  'help.open.alt': {
    hotkey: '?',
    meta: {
      name: 'hotkeys.actions.openHelp',
      group: GENERAL_GROUP,
      description: 'hotkeys.descriptions.openHelp',
    },
  },
} as const satisfies Record<string, AppHotkeyDeclaration>;
