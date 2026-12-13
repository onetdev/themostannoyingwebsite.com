'use client';

import { useEffect, useState } from 'react';
import { usePathname } from '@/i18n/runtime/navigation';
import { emit } from '@/platform/events/event-bus';
import { useRuntimeStore } from '@/stores';

export const useNavigationStats = () => {
  const incrementNavigationCount = useRuntimeStore(
    (state) => state.incrementNavigationCount,
  );
  const [navigationCount, setNavigationCount] = useState(0);
  const pathName = usePathname();

  useEffect(() => {
    setNavigationCount((prevCount) => prevCount + 1);
    incrementNavigationCount();
    emit('navigation:changed', { path: pathName });
  }, [incrementNavigationCount, pathName]);

  return navigationCount;
};
