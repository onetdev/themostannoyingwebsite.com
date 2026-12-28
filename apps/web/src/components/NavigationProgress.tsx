'use client';

import { clsx } from 'cn';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { shouldTrackNavigation } from '@/platform/navigation/progress/detect';
import {
  isNavigationPhaseVisible,
  type NavigationProgressPhase,
  transitionNavigationPhase,
} from '@/platform/navigation/progress/state-machine/phase';
import {
  completeNavigation,
  getNavigationProgressServerSnapshot,
  getNavigationProgressSnapshot,
  startNavigation,
  subscribeToNavigationProgress,
} from '@/platform/navigation/progress/store';

/** Delay before showing the bar, so prefetched/instant navigations never flash. */
const SHOW_DELAY_MS = 200;
/** Time the bar takes to reach 100% once the route has changed. */
const SNAP_MS = 200;
/** Opacity fade after the bar is full. */
const FADE_MS = 200;
/** Cancelled or blocked navigations must not leave the bar on screen. */
const SAFETY_TIMEOUT_MS = 10_000;

const currentSearch = (searchParams: URLSearchParams): string =>
  searchParams.toString();

/**
 * Fixed, 2px progress bar for client-side navigations. Mounted once in the
 * public layout.
 *
 * Navigation start is inferred because the App Router has no router events:
 * - plain internal anchor clicks (capture phase, before Next handles them)
 * - browser back/forward (`popstate`)
 * - programmatic `router.push`/`replace` via `@/i18n/runtime/navigation`
 *
 * Completion is observed from a real route change, with a safety timeout for
 * blocked or same-URL navigations.
 */
export function NavigationProgress() {
  const { status, navigationId } = useSyncExternalStore(
    subscribeToNavigationProgress,
    getNavigationProgressSnapshot,
    getNavigationProgressServerSnapshot,
  );
  const pathname = usePathname();
  const search = currentSearch(useSearchParams());
  const route = `${pathname}?${search}`;
  const [phase, setPhase] = useState<NavigationProgressPhase>('idle');
  const routeRef = useRef(route);
  const locationRef = useRef({ pathname, search });

  useEffect(() => {
    locationRef.current = { pathname, search };
  }, [pathname, search]);

  // A new navigation started: wait out the flash guard, then trickle.
  // biome-ignore lint/correctness/useExhaustiveDependencies: navigationId is a restart trigger, not read inside the effect.
  useEffect(() => {
    if (status !== 'loading') {
      return;
    }

    setPhase((current) =>
      transitionNavigationPhase(current, 'NAVIGATION_STARTED'),
    );

    const showTimer = window.setTimeout(
      () => setPhase((current) => transitionNavigationPhase(current, 'SHOW')),
      SHOW_DELAY_MS,
    );
    const safetyTimer = window.setTimeout(
      completeNavigation,
      SAFETY_TIMEOUT_MS,
    );

    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(safetyTimer);
    };
  }, [navigationId, status]);

  // The route actually changed, so the navigation is done.
  useEffect(() => {
    if (routeRef.current === route) {
      return;
    }

    routeRef.current = route;
    completeNavigation();
  }, [route]);

  useEffect(() => {
    if (status !== 'idle') {
      return;
    }

    setPhase((current) =>
      transitionNavigationPhase(current, 'NAVIGATION_SETTLED'),
    );
  }, [status]);

  // Run the finishing sequence: snap to 100%, then fade out.
  useEffect(() => {
    if (phase !== 'completing' && phase !== 'fading') {
      return;
    }

    const event = phase === 'completing' ? 'SNAP_DONE' : 'FADE_DONE';
    const timer = window.setTimeout(
      () => setPhase((current) => transitionNavigationPhase(current, event)),
      phase === 'completing' ? SNAP_MS : FADE_MS,
    );

    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (shouldTrackNavigation(event)) {
        startNavigation();
      }
    };
    const handlePopState = () => {
      const { pathname: currentPath, search: currentQuery } =
        locationRef.current;
      const query = currentQuery ? `?${currentQuery}` : '';

      // Hash-only history traversal does not mount a new route.
      if (
        window.location.pathname === currentPath &&
        window.location.search === query
      ) {
        return;
      }

      startNavigation();
    };

    // Capture phase: Next's Link handler runs first in the bubble phase and
    // calls `preventDefault()` for every client navigation, so a bubble-phase
    // listener could never distinguish it from a blocked link.
    document.addEventListener('click', handleClick, true);
    window.addEventListener('popstate', handlePopState);

    return () => {
      document.removeEventListener('click', handleClick, true);
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={clsx(
        'pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 transition-opacity duration-200 motion-reduce:transition-none',
        isNavigationPhaseVisible(phase) ? 'opacity-100' : 'opacity-0',
      )}
    >
      <div
        key={navigationId}
        data-phase={phase}
        data-testid="navigation-progress"
        className="navigation-progress-bar h-full w-full origin-left bg-primary shadow-[0_0_8px_var(--primary)] rtl:origin-right"
      />
    </div>
  );
}
