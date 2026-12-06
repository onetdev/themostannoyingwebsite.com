'use client';

import type { PropsWithChildren } from 'react';
import { HotkeysProvider, type HotkeysProviderProps } from './facade';

export type HotkeysScopeProviderProps = PropsWithChildren<
  Pick<HotkeysProviderProps, 'exclusive' | 'scope'>
>;

/**
 * Scoped keyboard owner for surfaces such as the shorts player and the
 * screensaver. Features use this wrapper instead of importing the library.
 */
export function HotkeysScopeProvider({
  children,
  exclusive,
  scope,
}: HotkeysScopeProviderProps) {
  return (
    <HotkeysProvider scope={scope} exclusive={exclusive}>
      {children}
    </HotkeysProvider>
  );
}
