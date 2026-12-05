const SEARCH_INPUT_SELECTOR = 'input[data-search-input], input[name="search"]';

let pendingSearchFocus = false;

/**
 * Focuses the best visible search field. Inputs are tried newest-first, so
 * the full search page field wins over the compact header one.
 */
export function tryFocusSearchInput(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }

  const inputs = Array.from(
    document.querySelectorAll<HTMLInputElement>(SEARCH_INPUT_SELECTOR),
  );

  for (let index = inputs.length - 1; index >= 0; index -= 1) {
    const input = inputs[index];

    input.focus();

    if (document.activeElement === input) {
      input.select();
      return true;
    }
  }

  return false;
}

/**
 * Focuses a visible search field, or marks a pending focus for the next
 * SearchForm mount. Returns `false` when the caller has to navigate to
 * `/search` first.
 */
export function requestSearchFocus(): boolean {
  if (tryFocusSearchInput()) {
    return true;
  }

  pendingSearchFocus = true;
  return false;
}

/**
 * Consumes the pending flag only when a search field actually took focus.
 * The header form mounts before the page form on small screens, so a failed
 * attempt must leave the flag for the next form.
 */
export function consumePendingSearchFocus(): boolean {
  if (!pendingSearchFocus || !tryFocusSearchInput()) {
    return false;
  }

  pendingSearchFocus = false;
  return true;
}

export function resetPendingSearchFocusForTests(): void {
  pendingSearchFocus = false;
}
