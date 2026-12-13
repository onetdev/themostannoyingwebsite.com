'use client';

import { useEffect } from 'react';

import { useExperimentPreferencesStore } from '@/stores';

export default function DisableAllOnMount() {
  const allDisabled = useExperimentPreferencesStore(
    (state) => state.allDisable,
  );

  useEffect(() => {
    allDisabled();
  }, [allDisabled]);

  return null;
}
