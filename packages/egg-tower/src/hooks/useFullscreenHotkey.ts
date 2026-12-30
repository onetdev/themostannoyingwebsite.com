'use client';

import { type RefObject, useEffect } from 'react';
import { isEditableTarget } from '#/utils/editable-target';

export interface FullscreenHotkeyOptions {
  /** The element to request fullscreen on (also the keyboard owner). */
  targetRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  /** Additional dynamic blocker (e.g. an open drawer). */
  isBlocked?: () => boolean;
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
  isBlocked,
  onToggle,
}: FullscreenHotkeyOptions): void {
  useEffect(() => {
    const target = targetRef.current;
    if (!target) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !enabled ||
        isBlocked?.() ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.repeat ||
        event.key.toLowerCase() !== 'g' ||
        isEditableTarget(event.target)
      ) {
        return;
      }
      if (
        target.requestFullscreen === undefined ||
        (typeof document !== 'undefined' &&
          document.fullscreenEnabled === false)
      ) {
        return;
      }
      event.preventDefault();
      onToggle();
    };
    target.addEventListener('keydown', onKeyDown);
    return () => target.removeEventListener('keydown', onKeyDown);
  }, [enabled, isBlocked, onToggle, targetRef]);
}
