'use client';

import { useCallback } from 'react';
import { useEvent } from '@/core/react';
import { useRuntimeStore } from '@/stores';
import { useGlobalHotkeys } from '../hooks/useGlobalHotkeys';
import { HotkeysDialog } from './HotkeysDialog';

/**
 * Global shortcut listener plus the help dialog. Mount once inside the public
 * layout; the short feed and screensaver suspend it through exclusive scopes.
 */
export function GlobalHotkeys() {
  const visible = useRuntimeStore((state) => state.hotkeysModal.visible);
  const setHotkeysModal = useRuntimeStore((state) => state.setHotkeysModal);

  const openHelp = useCallback(() => {
    setHotkeysModal({ visible: true });
  }, [setHotkeysModal]);

  useGlobalHotkeys({ onOpenHelp: openHelp });

  useEvent(
    'ui:modal:dismiss-signaled',
    () => setHotkeysModal({ visible: false }),
    visible,
  );

  return (
    <HotkeysDialog
      open={visible}
      onOpenChange={(open) => setHotkeysModal({ visible: open })}
    />
  );
}
