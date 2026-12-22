'use client';

import { type TransitionEvent, useCallback, useEffect, useState } from 'react';
import { useHasHighPriorityResource } from '@/platform/events/runtime-resources';
import { useRuntimeStore } from '@/stores';

type FadePhase = 'visible' | 'fading-out' | 'hidden' | 'entering';

export interface HighPriorityResourceFade {
  /** True until the fade-out transition finishes; then the consumer unmounts. */
  isMounted: boolean;
  /** True when the element should sit at full opacity. */
  isVisible: boolean;
  /** True while a high-priority runtime resource is active (animations should pause). */
  isPaused: boolean;
  /** Attach to the fading element's `onTransitionEnd` handler. */
  onTransitionEnd: (event: TransitionEvent<HTMLElement>) => void;
}

/**
 * Fades a decorative layer out while a high-priority runtime resource is
 * active, unmounts it once transparent so blur/filter layers and compositor
 * work are released during demand, and fades it back in afterward. Honors
 * reduced motion by skipping the transition.
 */
export function useHighPriorityResourceFade({
  durationMs = 300,
}: {
  durationMs?: number;
} = {}): HighPriorityResourceFade {
  const isActive = useHasHighPriorityResource();
  const isReducedMotion = useRuntimeStore((state) => state.systemReducedMotion);
  const [phase, setPhase] = useState<FadePhase>('visible');

  useEffect(() => {
    if (isActive) {
      setPhase((current) => {
        if (current === 'hidden') return current;
        return isReducedMotion ? 'hidden' : 'fading-out';
      });
      return;
    }
    setPhase((current) => {
      if (current === 'visible') return current;
      return isReducedMotion ? 'visible' : 'entering';
    });
  }, [isActive, isReducedMotion]);

  // Safety net: unmount even if the browser never emits `transitionend`
  // (hidden tab, interrupted transition, strict test environments).
  useEffect(() => {
    if (phase !== 'fading-out') {
      return;
    }
    const timeout = window.setTimeout(() => {
      setPhase((current) => (current === 'fading-out' ? 'hidden' : current));
    }, durationMs + 100);
    return () => window.clearTimeout(timeout);
  }, [phase, durationMs]);

  // Mount transparent, then flip to opaque on a later frame so the browser
  // paints the starting opacity and animates the fade in.
  useEffect(() => {
    if (phase !== 'entering') {
      return;
    }
    let secondFrame = 0;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        setPhase((current) => (current === 'entering' ? 'visible' : current));
      });
    });
    return () => {
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
    };
  }, [phase]);

  const onTransitionEnd = useCallback(
    (event: TransitionEvent<HTMLElement>) => {
      if (
        !isActive ||
        event.target !== event.currentTarget ||
        event.propertyName !== 'opacity'
      ) {
        return;
      }
      setPhase((current) => (current === 'fading-out' ? 'hidden' : current));
    },
    [isActive],
  );

  return {
    isMounted: phase !== 'hidden',
    isVisible: phase === 'visible',
    isPaused: isActive,
    onTransitionEnd,
  };
}
