import { type RefObject, useEffect } from 'react';

/**
 * Dismisses a popover or menu on an outside pointer down or the Escape key.
 * Shared by the top-bar menus, the event history and the side drawers.
 */
export function useDismissMenu(
  containerRef: RefObject<HTMLElement | null>,
  isOpen: boolean,
  onDismiss: () => void,
  options: { escapeOnly?: boolean } = {},
): void {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (options.escapeOnly) {
        return;
      }
      if (!containerRef.current?.contains(event.target as Node)) {
        onDismiss();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, containerRef, onDismiss, options.escapeOnly]);
}
