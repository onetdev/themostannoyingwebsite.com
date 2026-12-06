import { useRouter } from '@/core/i18n/navigation';
import { defineHotkeyContribution, useGuardedHotkeys } from '@/core/keyboard';
import { navigationHotkeyDefinitions } from './navigation';

export const navigationHotkeys = defineHotkeyContribution(
  'navigation',
  navigationHotkeyDefinitions,
  function NavigationBindings({ hotkeys }) {
    const router = useRouter();

    useGuardedHotkeys([
      { hotkey: hotkeys['nav.home'], callback: () => router.push('/') },
      {
        hotkey: hotkeys['nav.articles'],
        callback: () => router.push('/articles'),
      },
      {
        hotkey: hotkeys['nav.shorts'],
        callback: () => router.push('/shorts'),
      },
      {
        hotkey: hotkeys['nav.plans'],
        callback: () => router.push('/plans'),
      },
      {
        hotkey: hotkeys['nav.donate'],
        callback: () => router.push('/donate'),
      },
      {
        hotkey: hotkeys['nav.virgin'],
        callback: () => router.push('/virgin'),
      },
      {
        hotkey: hotkeys['nav.contact'],
        callback: () => router.push('/contact'),
      },
      {
        hotkey: hotkeys['nav.eggTower'],
        callback: () => router.push('/games/egg-tower'),
      },
      {
        hotkey: hotkeys['settings.open'],
        callback: () => router.push('/settings'),
      },
      {
        hotkey: hotkeys['settings.open.alt'],
        callback: () => router.push('/settings'),
      },
      {
        hotkey: hotkeys['nav.achievements'],
        callback: () => router.push('/achievements'),
      },
    ]);

    return null;
  },
);
