/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { useEffect, useRef } from 'react';
import { HotkeysProvider } from '@/platform/keyboard';
import {
  SearchFocusProvider,
  useSearchFocus,
} from '@/platform/keyboard/search-focus';
import { searchHotkeys } from './search-bindings';

const mockRouter = { push: jest.fn() };

jest.mock('@/platform/i18n/navigation', () => ({
  useRouter: () => mockRouter,
}));

const SearchBindings = searchHotkeys.Bindings;

function RegisteredSearchInput() {
  const { register } = useSearchFocus();
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return register({ priority: 1, ref });
  }, [register]);

  return <input ref={ref} aria-label="Search" name="search" />;
}

function renderSearch({ withInput = true } = {}) {
  if (!SearchBindings) {
    throw new Error('Search bindings are missing');
  }

  render(
    <SearchFocusProvider>
      <HotkeysProvider
        appHotkeys={searchHotkeys.definitions}
        defaultOptions={{ platform: 'windows' }}
      >
        <SearchBindings hotkeys={searchHotkeys.definitions} />
        {withInput ? <RegisteredSearchInput /> : null}
        <input aria-label="Other input" />
      </HotkeysProvider>
    </SearchFocusProvider>,
  );
}

function press(key: string, init: KeyboardEventInit = {}) {
  fireEvent.keyDown(document, { key, ...init });
}

describe('searchHotkeys', () => {
  beforeEach(() => {
    mockRouter.push.mockClear();
    document.body.innerHTML = '';
    document.body.focus();
  });

  it('focuses the registered search field with /', () => {
    renderSearch();

    press('/');

    expect(screen.getByRole('textbox', { name: 'Search' })).toHaveFocus();
  });

  it('focuses the registered search field with Mod+K', () => {
    renderSearch();

    press('k', { ctrlKey: true });

    expect(screen.getByRole('textbox', { name: 'Search' })).toHaveFocus();
  });

  it('navigates to search when no field is registered', () => {
    renderSearch({ withInput: false });

    press('/');

    expect(mockRouter.push).toHaveBeenCalledWith('/search');
  });

  it('ignores the shortcut while typing in another field', () => {
    renderSearch();

    const other = screen.getByRole('textbox', { name: 'Other input' });
    other.focus();
    fireEvent.keyDown(other, { key: '/' });

    expect(screen.getByRole('textbox', { name: 'Search' })).not.toHaveFocus();
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});
