import type { ComponentType } from 'react';
import {
  type AppHotkeyDeclaration,
  type AppHotkeys,
  type DefinedAppHotkeys,
  defineAppHotkeys,
} from './facade';

type AppHotkeyDefinitions<T extends Record<string, AppHotkeyDeclaration>> =
  Parameters<typeof defineAppHotkeys<T>>[0];

/**
 * One feature's keyboard contribution. Global contributions expose a
 * `Bindings` component; surface-scoped contributions (such as the shorts
 * player) omit it and mount their own hook inside the scope.
 */
export type HotkeyContribution<T extends AppHotkeys = AppHotkeys> = {
  id: string;
  definitions: T;
  Bindings?: ComponentType<{ hotkeys: T }>;
};

/**
 * Declares a typed contribution. `defineAppHotkeys` is called here so the
 * contribution owns its literal keys, and the root registry can spread the
 * results into `defineAppHotkeys` again.
 */
export function defineHotkeyContribution<
  const T extends Record<string, AppHotkeyDeclaration>,
>(
  id: string,
  definitions: AppHotkeyDefinitions<T>,
  Bindings?: ComponentType<{ hotkeys: DefinedAppHotkeys<T> }>,
): HotkeyContribution<DefinedAppHotkeys<T>> {
  return {
    id,
    definitions: defineAppHotkeys(definitions),
    Bindings,
  };
}
