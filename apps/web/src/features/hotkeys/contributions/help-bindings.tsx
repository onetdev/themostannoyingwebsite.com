'use client';

import {
  defineHotkeyContribution,
  useGuardedHotkeys,
} from '@/platform/keyboard';
import { useRuntimeStore } from '@/stores';
import { helpHotkeyDefinitions } from './help';

export const helpHotkeys = defineHotkeyContribution(
  'help',
  helpHotkeyDefinitions,
  function HelpBindings({ hotkeys }) {
    const setHotkeysModal = useRuntimeStore((state) => state.setHotkeysModal);

    useGuardedHotkeys([
      {
        hotkey: hotkeys['help.open'],
        callback: () => setHotkeysModal({ visible: true }),
      },
      {
        hotkey: hotkeys['help.open.alt'],
        callback: () => setHotkeysModal({ visible: true }),
      },
    ]);

    return null;
  },
);
