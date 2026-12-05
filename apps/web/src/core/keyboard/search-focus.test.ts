/**
 * @jest-environment jsdom
 */
import {
  consumePendingSearchFocus,
  requestSearchFocus,
  resetPendingSearchFocusForTests,
  tryFocusSearchInput,
} from './search-focus';

function makeInput(name = 'search', marker = true): HTMLInputElement {
  const input = document.createElement('input');
  input.name = name;

  if (marker) {
    input.dataset.searchInput = '';
  }

  document.body.append(input);
  return input;
}

describe('search focus', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    resetPendingSearchFocusForTests();
  });

  afterEach(() => {
    document.body.innerHTML = '';
    resetPendingSearchFocusForTests();
  });

  it('focuses the newest visible input first', () => {
    makeInput();
    const pageInput = makeInput();

    expect(tryFocusSearchInput()).toBe(true);
    expect(document.activeElement).toBe(pageInput);
  });

  it('falls back to the search input name', () => {
    const input = makeInput('search', false);

    expect(tryFocusSearchInput()).toBe(true);
    expect(document.activeElement).toBe(input);
  });

  it('marks a pending focus when no field exists', () => {
    expect(requestSearchFocus()).toBe(false);

    const input = makeInput();

    expect(consumePendingSearchFocus()).toBe(true);
    expect(document.activeElement).toBe(input);
  });

  it('keeps the pending focus when the first attempt cannot focus', () => {
    expect(requestSearchFocus()).toBe(false);

    const disabled = makeInput();
    disabled.disabled = true;

    expect(consumePendingSearchFocus()).toBe(false);

    const input = makeInput();

    expect(consumePendingSearchFocus()).toBe(true);
    expect(document.activeElement).toBe(input);
  });

  it('does nothing when no focus is pending', () => {
    makeInput();

    expect(consumePendingSearchFocus()).toBe(false);
  });
});
