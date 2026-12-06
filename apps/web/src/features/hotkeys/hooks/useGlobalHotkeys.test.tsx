/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { HotkeysProvider } from '@tanstack/react-hotkeys';
import { fireEvent, render, screen } from '@testing-library/react';
import { useEffect, useRef } from 'react';
import { appHotkeys } from '@/app/bootstrap/hotkeys/registry';
import {
  SearchFocusProvider,
  useSearchFocus,
} from '@/core/keyboard/search-focus';
import { useRuntimeStore, useUserPreferencesStore } from '@/stores';
import { useGlobalHotkeys } from './useGlobalHotkeys';

const mockRouter = { push: jest.fn() };
const mockSetTheme = jest.fn();
let mockTheme: AppTheme | undefined = 'system';

jest.mock('@/core/i18n/navigation', () => ({
  useRouter: () => mockRouter,
}));

jest.mock(
  '@wrksz/themes/client',
  () => ({
    useTheme: () => ({ theme: mockTheme, setTheme: mockSetTheme }),
  }),
  // The package only ships an `import` export condition, which Jest's CJS
  // resolver cannot match; the mock is virtual so no disk module is required.
  { virtual: true },
);

function RegisteredSearchInput() {
  const { register } = useSearchFocus();
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return register({ priority: 1, ref });
  }, [register]);

  return <input ref={ref} aria-label="Search" name="search" />;
}

function Harness({ onOpenHelp }: { onOpenHelp: () => void }) {
  useGlobalHotkeys({ onOpenHelp });

  return <RegisteredSearchInput />;
}

function NoInputHarness({ onOpenHelp }: { onOpenHelp: () => void }) {
  useGlobalHotkeys({ onOpenHelp });
  return null;
}

function renderHarness({
  suspendCharacterKeys = false,
  withInput = true,
}: {
  suspendCharacterKeys?: boolean;
  withInput?: boolean;
} = {}) {
  const onOpenHelp = jest.fn();

  render(
    <SearchFocusProvider>
      <HotkeysProvider
        appHotkeys={appHotkeys}
        defaultOptions={{ platform: 'windows' }}
        suspendCharacterKeys={suspendCharacterKeys}
      >
        {withInput ? (
          <Harness onOpenHelp={onOpenHelp} />
        ) : (
          <NoInputHarness onOpenHelp={onOpenHelp} />
        )}
      </HotkeysProvider>
    </SearchFocusProvider>,
  );

  return {
    input: withInput ? screen.getByRole('textbox') : null,
    onOpenHelp,
  };
}

function press(key: string, init: KeyboardEventInit = {}) {
  fireEvent.keyDown(document, { key, ...init });
}

describe('useGlobalHotkeys', () => {
  beforeEach(() => {
    mockRouter.push.mockClear();
    mockSetTheme.mockClear();
    mockTheme = 'system';
    useRuntimeStore.setState({
      hotkeysModal: { visible: false },
      shareModalData: { visible: false },
    });
    useUserPreferencesStore.setState({
      hotkeysEnabled: true,
      suspendCharacterKeys: false,
    });
    document.body.innerHTML = '';
    document.body.focus();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('opens the help dialog with F1 and ?', () => {
    const { onOpenHelp } = renderHarness();

    press('F1');
    expect(onOpenHelp).toHaveBeenCalledTimes(1);

    press('?');
    expect(onOpenHelp).toHaveBeenCalledTimes(2);
  });

  it('focuses search with /', () => {
    const { input } = renderHarness();

    press('/');

    expect(input).toHaveFocus();
  });

  it('focuses search with Mod+K', () => {
    const { input } = renderHarness();

    press('k', { ctrlKey: true });

    expect(input).toHaveFocus();
  });

  it('navigates to the search page when no field is visible', () => {
    renderHarness({ withInput: false });

    press('/');

    expect(mockRouter.push).toHaveBeenCalledWith('/search');
  });

  it('navigates home with G then H', () => {
    renderHarness();

    press('G');
    press('H');

    expect(mockRouter.push).toHaveBeenCalledWith('/');
  });

  it('navigates to settings with Mod+, and G then comma', () => {
    renderHarness();

    press(',', { ctrlKey: true });
    expect(mockRouter.push).toHaveBeenCalledWith('/settings');

    mockRouter.push.mockClear();
    press('G');
    press(',');

    expect(mockRouter.push).toHaveBeenCalledWith('/settings');
  });

  it('navigates to contact and Egg Tower with G sequences', () => {
    renderHarness();

    press('G');
    press('C');
    expect(mockRouter.push).toHaveBeenCalledWith('/contact');

    press('G');
    press('E');
    expect(mockRouter.push).toHaveBeenCalledWith('/games/egg-tower');
  });

  it('cycles the theme with Shift+T', () => {
    renderHarness();

    press('T', { shiftKey: true });

    expect(mockSetTheme).toHaveBeenCalledWith('light');
  });

  it('opens the share dialog with Shift+S', () => {
    renderHarness();

    press('S', { shiftKey: true });

    expect(useRuntimeStore.getState().shareModalData.visible).toBe(true);
  });

  it('ignores character shortcuts while typing', () => {
    const { input } = renderHarness();
    input?.focus();

    press('/');
    press('T', { shiftKey: true });

    expect(input).toHaveFocus();
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockSetTheme).not.toHaveBeenCalled();
  });

  it('ignores shortcuts while an overlay is open', () => {
    const { onOpenHelp } = renderHarness();
    const overlay = document.createElement('div');
    overlay.dataset.slot = 'dialog-content';
    document.body.append(overlay);

    press('F1');
    press('G');
    press('H');

    expect(onOpenHelp).not.toHaveBeenCalled();
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it('suspends character keys but keeps F1 and Mod+K', () => {
    const { input, onOpenHelp } = renderHarness({
      suspendCharacterKeys: true,
    });

    press('/');
    expect(input).not.toHaveFocus();

    press('F1');
    expect(onOpenHelp).toHaveBeenCalledTimes(1);

    press('k', { ctrlKey: true });
    expect(input).toHaveFocus();
  });
});
