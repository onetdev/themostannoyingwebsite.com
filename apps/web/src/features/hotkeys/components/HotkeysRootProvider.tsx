'use client';

import type { PropsWithChildren } from 'react';
import { type AppHotkeys, HotkeysProvider } from '@/core/keyboard';
import { APP_HOTKEY_SCOPE } from '@/core/keyboard/scopes';
import { useUserPreferencesStore } from '@/stores';

export type HotkeysRootProviderProps = PropsWithChildren<{
  appHotkeys: AppHotkeys;
}>;

/**
 * Root hotkey scope. The user preferences store decides whether hotkeys are
 * active at all, and whether character-key shortcuts are suspended for
 * WCAG 2.1.4. The app registry is supplied by the composition root.
 */
export function HotkeysRootProvider({
  appHotkeys,
  children,
}: HotkeysRootProviderProps) {
  const hotkeysEnabled = useUserPreferencesStore(
    (state) => state.hotkeysEnabled,
  );
  const suspendCharacterKeys = useUserPreferencesStore(
    (state) => state.suspendCharacterKeys,
  );

  return (
    <HotkeysProvider
      appHotkeys={appHotkeys}
      scope={APP_HOTKEY_SCOPE}
      enabled={hotkeysEnabled}
      suspendCharacterKeys={suspendCharacterKeys}
    >
      {children}
    </HotkeysProvider>
  );
}
