/**
 * Explicit phase machine for the global navigation progress bar.
 *
 * The bar is driven by two independent inputs — the navigation store status
 * and real route changes — plus the elapsed-time timers that animate the bar
 * to completion. Keeping the transitions in one pure function makes the
 * allowed phase changes reviewable and testable without React.
 */
export type NavigationProgressPhase =
  'idle' | 'pending' | 'trickling' | 'completing' | 'fading';

export type NavigationProgressEvent =
  | 'NAVIGATION_STARTED'
  | 'SHOW'
  | 'NAVIGATION_SETTLED'
  | 'SNAP_DONE'
  | 'FADE_DONE';

export function transitionNavigationPhase(
  phase: NavigationProgressPhase,
  event: NavigationProgressEvent,
): NavigationProgressPhase {
  switch (event) {
    case 'NAVIGATION_STARTED':
      return phase === 'trickling' ? phase : 'pending';
    case 'SHOW':
      return 'trickling';
    case 'NAVIGATION_SETTLED':
      if (phase === 'pending') return 'idle';
      if (phase === 'trickling') return 'completing';
      return phase;
    case 'SNAP_DONE':
      return phase === 'completing' ? 'fading' : phase;
    case 'FADE_DONE':
      return phase === 'fading' ? 'idle' : phase;
  }
}

export const isNavigationPhaseVisible = (
  phase: NavigationProgressPhase,
): boolean => phase === 'trickling' || phase === 'completing';
