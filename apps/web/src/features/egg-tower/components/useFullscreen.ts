'use client';

import { type RefObject, useCallback, useEffect, useState } from 'react';

export interface FullscreenControls {
  isFullscreen: boolean;
  toggleFullscreen: () => void;
}

/**
 * Toggles browser fullscreen on a specific element and tracks the state via
 * `fullscreenchange`. Kept tiny so the game frame (and not the whole page)
 * enters fullscreen while the HUD remains mounted over the canvas.
 */
export function useFullscreen(
  targetRef: RefObject<HTMLElement | null>,
): FullscreenControls {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => {
      setIsFullscreen(
        Boolean(document.fullscreenElement) &&
          document.fullscreenElement === targetRef.current,
      );
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, [targetRef]);

  const toggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined') {
      return;
    }
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
      return;
    }
    const target = targetRef.current;
    if (target?.requestFullscreen) {
      void target.requestFullscreen().catch(() => undefined);
    }
  }, [targetRef]);

  return { isFullscreen, toggleFullscreen };
}
