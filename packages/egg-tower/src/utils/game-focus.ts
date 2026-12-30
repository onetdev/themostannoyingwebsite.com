/** Keyboard-focus helpers for the game surface. */

/** Returns the canvas inside a game frame (or the canvas itself). */
export function getGameCanvas(
  target: HTMLElement | null,
): HTMLCanvasElement | null {
  if (!target) {
    return null;
  }
  if (target instanceof HTMLCanvasElement) {
    return target;
  }
  const canvas = target.querySelector('canvas');
  return canvas instanceof HTMLCanvasElement ? canvas : null;
}

/** Focuses the game canvas without scrolling the page. */
export function focusGameCanvas(target: HTMLElement | null): void {
  getGameCanvas(target)?.focus({ preventScroll: true });
}

/**
 * Focuses the canvas only when nothing else owns focus, so loading/remounting
 * never steals focus from a control the user already reached.
 */
export function focusGameCanvasIfIdle(target: HTMLElement | null): void {
  if (typeof document === 'undefined') {
    return;
  }
  const active = document.activeElement;
  const isIdle =
    active === null ||
    active === document.body ||
    active === document.documentElement;
  if (isIdle) {
    focusGameCanvas(target);
  }
}

/**
 * Returns focus to the game canvas after an overlay/dialog closes. Skips when
 * focus is still on a control inside the game frame or inside another modal.
 */
export function restoreGameFocus(target: HTMLElement | null): void {
  if (typeof document === 'undefined') {
    return;
  }
  const active = document.activeElement;
  if (active instanceof HTMLElement) {
    if (target?.contains(active)) {
      return;
    }
    if (active.closest('[aria-modal="true"], [role="dialog"]')) {
      return;
    }
  }
  focusGameCanvas(target);
}
