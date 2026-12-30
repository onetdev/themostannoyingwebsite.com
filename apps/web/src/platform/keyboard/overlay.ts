const BLOCKING_OVERLAY_SELECTOR = [
  '[data-slot="dialog-content"]',
  '[data-slot="sheet-content"]',
  '[data-slot="select-content"]',
  '[data-slot="popover-content"]',
  '[data-slot="navigation-menu-content"]',
  '[role="dialog"]',
  '[role="menu"]',
  '[role="listbox"]',
].join(',');

const KEYBOARD_OWNER_SELECTOR = '[data-keyboard-owner]';

/**
 * Overlays and embedded surfaces that own the keyboard. Global shortcuts must
 * stay out of their way so `/` or `G H` cannot fire behind an open dialog,
 * menu, shorts feed, or the focused game canvas/frame.
 */
export function hasBlockingOverlay(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }

  if (document.body.dataset.shortsPlayer === 'true') {
    return true;
  }

  const active = document.activeElement;
  if (active instanceof Element && active.closest(KEYBOARD_OWNER_SELECTOR)) {
    return true;
  }

  return Boolean(document.querySelector(BLOCKING_OVERLAY_SELECTOR));
}
