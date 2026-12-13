'use client';

import { useDebugStore } from '@/features/debug/stores';
import { useAllEvents } from '@/platform/react';

export function useEventHistoryListener() {
  const isHistoryEnabled = useDebugStore(
    (state) => state.isEventHistoryEnabled,
  );
  const pushEventToHistory = useDebugStore((state) => state.pushEventToHistory);

  useAllEvents(({ name, data }) => {
    if (!isHistoryEnabled) {
      return;
    }
    pushEventToHistory(name, data as AppEvents[keyof AppEvents]);
  });
}
