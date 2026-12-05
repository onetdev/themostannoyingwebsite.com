'use client';

import { useAppHotkeys, useHotkeys } from '@tanstack/react-hotkeys';
import { useTheme } from '@wrksz/themes/client';
import { useCallback } from 'react';
import { useRouter } from '@/core/i18n/navigation';
import { useSearchFocus } from '@/core/keyboard/search-focus';
import { useRuntimeStore } from '@/stores';
import { hasBlockingOverlay } from '../utils/overlay';
import { getNextTheme } from '../utils/theme';

type UseGlobalHotkeysOptions = {
  onOpenHelp: () => void;
};

/**
 * Registers every app hotkey. The registry powers the help dialog; this hook
 * is the only place that binds the actions to real callbacks.
 */
export function useGlobalHotkeys({ onOpenHelp }: UseGlobalHotkeysOptions) {
  const hotkeys = useAppHotkeys();
  const router = useRouter();
  const { requestFocus } = useSearchFocus();
  const { theme, setTheme } = useTheme();
  const showShareModal = useRuntimeStore((state) => state.showShareModal);

  const guard = useCallback(
    (action: () => void) => () => {
      if (hasBlockingOverlay()) {
        return;
      }

      action();
    },
    [],
  );

  const focusSearch = useCallback(() => {
    if (!requestFocus()) {
      router.push('/search');
    }
  }, [requestFocus, router]);

  const cycleTheme = useCallback(() => {
    setTheme(getNextTheme(theme));
  }, [setTheme, theme]);

  useHotkeys([
    { hotkey: hotkeys['help.open'], callback: guard(onOpenHelp) },
    { hotkey: hotkeys['help.open.alt'], callback: guard(onOpenHelp) },
    { hotkey: hotkeys['search.focus'], callback: guard(focusSearch) },
    { hotkey: hotkeys['search.focus.alt'], callback: guard(focusSearch) },
    {
      hotkey: hotkeys['nav.home'],
      callback: guard(() => router.push('/')),
    },
    {
      hotkey: hotkeys['nav.articles'],
      callback: guard(() => router.push('/articles')),
    },
    {
      hotkey: hotkeys['nav.shorts'],
      callback: guard(() => router.push('/shorts')),
    },
    {
      hotkey: hotkeys['nav.plans'],
      callback: guard(() => router.push('/plans')),
    },
    {
      hotkey: hotkeys['nav.donate'],
      callback: guard(() => router.push('/donate')),
    },
    {
      hotkey: hotkeys['nav.virgin'],
      callback: guard(() => router.push('/virgin')),
    },
    {
      hotkey: hotkeys['nav.contact'],
      callback: guard(() => router.push('/contact')),
    },
    {
      hotkey: hotkeys['nav.eggTower'],
      callback: guard(() => router.push('/games/egg-tower')),
    },
    {
      hotkey: hotkeys['settings.open'],
      callback: guard(() => router.push('/settings')),
    },
    {
      hotkey: hotkeys['settings.open.alt'],
      callback: guard(() => router.push('/settings')),
    },
    {
      hotkey: hotkeys['nav.achievements'],
      callback: guard(() => router.push('/achievements')),
    },
    { hotkey: hotkeys['theme.cycle'], callback: guard(cycleTheme) },
    {
      hotkey: hotkeys['share.open'],
      callback: guard(() => showShareModal()),
    },
  ]);
}
