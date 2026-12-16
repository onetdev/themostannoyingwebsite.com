import { createNavigation } from 'next-intl/navigation';
import { useMemo } from 'react';
import { startNavigation } from '@/platform/navigation/progress/store';
import { routing } from './routing';

// Lightweight wrappers around Next.js' navigation
// APIs that consider the routing configuration
const {
  Link,
  usePathname,
  useRouter: useTranslatedRouter,
} = createNavigation(routing);

export { Link, usePathname };

/**
 * `createNavigation`'s router, with the global navigation progress bar wired
 * into `push`/`replace`. This covers programmatic navigations (hotkeys, forms,
 * players) that never go through a `<Link>` click. `prefetch` and `refresh` are
 * intentionally left alone.
 */
export function useRouter() {
  const router = useTranslatedRouter();

  return useMemo(
    () => ({
      ...router,
      push: (...args: Parameters<typeof router.push>) => {
        startNavigation();
        return router.push(...args);
      },
      replace: (...args: Parameters<typeof router.replace>) => {
        startNavigation();
        return router.replace(...args);
      },
    }),
    [router],
  );
}
