'use client';

import { useCallback } from 'react';
import { useRouter } from '@/platform/i18n/navigation';
import {
  defineHotkeyContribution,
  useGuardedHotkeys,
} from '@/platform/keyboard';
import { useSearchFocus } from '@/platform/keyboard/search-focus';
import { searchHotkeyDefinitions } from './search';

export const searchHotkeys = defineHotkeyContribution(
  'search',
  searchHotkeyDefinitions,
  function SearchBindings({ hotkeys }) {
    const router = useRouter();
    const { requestFocus } = useSearchFocus();

    const focusSearch = useCallback(() => {
      if (!requestFocus()) {
        router.push('/search');
      }
    }, [requestFocus, router]);

    useGuardedHotkeys([
      { hotkey: hotkeys['search.focus'], callback: focusSearch },
      { hotkey: hotkeys['search.focus.alt'], callback: focusSearch },
    ]);

    return null;
  },
);
