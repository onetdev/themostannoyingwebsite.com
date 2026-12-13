'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { useBeforeUnload } from 'react-use';
import { emit } from '@/platform/events/event-bus';
import { useExperimentPreferencesStore } from '@/stores';

export function usePreventLeaving() {
  const t = useTranslations();
  const exitPrompt = useExperimentPreferencesStore(
    (state) => state.flags.exitPrompt,
  );

  useBeforeUnload(exitPrompt, t('common.app.exitPrompt'));

  useEffect(() => {
    if (exitPrompt) {
      const handleBeforeUnload = () => {
        emit('exit-prompt:shown');
      };
      window.addEventListener('beforeunload', handleBeforeUnload);
      return () =>
        window.removeEventListener('beforeunload', handleBeforeUnload);
    }
  }, [exitPrompt]);
}
