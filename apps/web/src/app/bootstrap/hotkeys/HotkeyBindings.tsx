'use client';

import { searchHotkeys } from '@/features/content/hotkeys/search-bindings';
import { helpHotkeys } from '@/features/hotkeys/contributions/help-bindings';
import { useAppHotkeys } from '@/platform/keyboard';
import { shareHotkeys } from '@/platform/share/hotkeys-bindings';
import { themeHotkeys } from '@/platform/theme/hotkeys-bindings';
import { navigationHotkeys } from './navigation-bindings';

const contributions = [
  navigationHotkeys,
  helpHotkeys,
  searchHotkeys,
  themeHotkeys,
  shareHotkeys,
];

/**
 * Mounts the global hotkey contributions. Surface-scoped contributions (the
 * shorts player) mount their own bindings inside their scope.
 */
export function HotkeyBindings() {
  const hotkeys = useAppHotkeys();

  return contributions.map((contribution) => {
    const Bindings = contribution.Bindings;

    return Bindings ? (
      <Bindings key={contribution.id} hotkeys={hotkeys} />
    ) : null;
  });
}
