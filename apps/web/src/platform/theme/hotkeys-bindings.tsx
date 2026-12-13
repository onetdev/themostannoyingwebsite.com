'use client';

import { useTheme } from '@wrksz/themes/client';
import {
  defineHotkeyContribution,
  useGuardedHotkeys,
} from '@/platform/keyboard';
import { getNextTheme } from './get-next-theme';
import { themeHotkeyDefinitions } from './hotkeys';

export const themeHotkeys = defineHotkeyContribution(
  'theme',
  themeHotkeyDefinitions,
  function ThemeBindings({ hotkeys }) {
    const { theme, setTheme } = useTheme();

    useGuardedHotkeys([
      {
        hotkey: hotkeys['theme.cycle'],
        callback: () => setTheme(getNextTheme(theme)),
      },
    ]);

    return null;
  },
);
