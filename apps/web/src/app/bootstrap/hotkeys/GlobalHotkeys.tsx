'use client';

import { HotkeysDialogHost } from '@/features/hotkeys/components';
import { HotkeyBindings } from './HotkeyBindings';

/**
 * Public-site keyboard surface: global bindings plus the generated help
 * dialog. The root provider lives in `ClientRootProviderContainer`.
 */
export function GlobalHotkeys() {
  return (
    <>
      <HotkeyBindings />
      <HotkeysDialogHost />
    </>
  );
}
