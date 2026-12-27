'use client';

import { type RefObject, useEffect } from 'react';
import { isEditableTarget } from '../utils/editable-target';

export interface FullscreenHotkeyOptions {
  /** The element to request fullscreen on. */
  targetRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  onToggle: () => void;
}

/**
 * `G` toggles fullscreen on the game frame. Skipped while a dialog is open,
 * audio is not ready, or the user is typing in a field. Extracted from the
 * game shell so its render component stays under the complexity budget.
 */
export function useFullscreenHotkey({
  targetRef,
  enabled,
  onToggle,
}: FullscreenHotkeyOptions): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !enabled ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.repeat ||
        event.key.toLowerCase() !== 'g' ||
        isEditableTarget(event.target)
      ) {
        return;
      }
      const target = targetRef.current;
      if (
        target?.requestFullscreen === undefined ||
        (typeof document !== 'undefined' &&
          document.fullscreenEnabled === false)
      ) {
        return;
      }
      event.preventDefault();
      onToggle();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, onToggle, targetRef]);
}
