'use client';

import {
  defineHotkeyContribution,
  useGuardedHotkeys,
} from '@/platform/keyboard';
import { useRuntimeStore } from '@/stores';
import { shareHotkeyDefinitions } from './hotkeys';

export const shareHotkeys = defineHotkeyContribution(
  'share',
  shareHotkeyDefinitions,
  function ShareBindings({ hotkeys }) {
    const showShareModal = useRuntimeStore((state) => state.showShareModal);

    useGuardedHotkeys([
      { hotkey: hotkeys['share.open'], callback: showShareModal },
    ]);

    return null;
  },
);
