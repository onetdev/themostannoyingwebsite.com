/**
 * Explicit phase machine for decorative layers that fade out while a
 * high-priority runtime resource is active and unmount once transparent.
 *
 * `visible` -> `fading-out` -> `hidden` -> `entering` -> `visible`.
 * Reduced motion collapses each fade straight to its end phase.
 */
export type FadePhase = 'visible' | 'fading-out' | 'hidden' | 'entering';

export type ResourceActivityEvent =
  | { type: 'ACTIVE_CHANGED'; isActive: boolean; isReducedMotion: boolean }
  | { type: 'FADE_TIMEOUT' }
  | { type: 'ENTER_FRAME' }
  | { type: 'TRANSITION_END' };

function transitionActiveChanged(
  phase: FadePhase,
  isActive: boolean,
  isReducedMotion: boolean,
): FadePhase {
  if (isActive) {
    if (phase === 'hidden') return phase;
    return isReducedMotion ? 'hidden' : 'fading-out';
  }

  if (phase === 'visible') return phase;
  return isReducedMotion ? 'visible' : 'entering';
}

export function transitionFadePhase(
  phase: FadePhase,
  event: ResourceActivityEvent,
): FadePhase {
  switch (event.type) {
    case 'ACTIVE_CHANGED':
      return transitionActiveChanged(
        phase,
        event.isActive,
        event.isReducedMotion,
      );
    case 'FADE_TIMEOUT':
    case 'TRANSITION_END':
      return phase === 'fading-out' ? 'hidden' : phase;
    case 'ENTER_FRAME':
      return phase === 'entering' ? 'visible' : phase;
  }
}
