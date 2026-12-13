'use client';

import { useEvent } from '@/platform/react';
import { useRuntimeStore } from '@/stores';
import { HotkeysDialog } from './HotkeysDialog';

/**
 * Owns the help dialog state. The bindings live in the app composition root so
 * this component stays free of feature dependencies.
 */
export function HotkeysDialogHost() {
  const visible = useRuntimeStore((state) => state.hotkeysModal.visible);
  const setHotkeysModal = useRuntimeStore((state) => state.setHotkeysModal);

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
