'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect } from 'react';
import { emit } from '@/platform/events/event-bus';
import { useExperimentPreferencesStore } from '@/stores';

export function useDisableContextMenu() {
  const t = useTranslations();
  const isDisabled = useExperimentPreferencesStore(
    (state) => state.flags.disableContextMenu,
  );
  const handleContextMenu = useCallback(
    (e: MouseEvent) => {
      e.preventDefault();
      emit('context-menu:triggered');
      alert(t('common.contextMenu.disabled'));
    },
    [t],
  );

  useEffect(() => {
    if (!isDisabled) return;

    document.addEventListener('contextmenu', handleContextMenu);

    return () => document.removeEventListener('contextmenu', handleContextMenu);
  }, [handleContextMenu, isDisabled]);
}
