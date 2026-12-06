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

/**
 * Overlays that own the keyboard. Global shortcuts must stay out of their way
 * so `/` or `G H` cannot fire behind an open dialog, menu, or the shorts feed.
 */
export function hasBlockingOverlay(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }

  if (document.body.dataset.shortsPlayer === 'true') {
    return true;
  }

  return Boolean(document.querySelector(BLOCKING_OVERLAY_SELECTOR));
}
