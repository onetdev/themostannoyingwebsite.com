/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import {
  HotkeysProvider,
  useAppHotkeys,
  useHotkeys,
} from '@tanstack/react-hotkeys';
import { fireEvent, render, screen } from '@testing-library/react';
import { appHotkeys } from '@/app/bootstrap/hotkeys/registry';
import { SHORTS_HOTKEY_SCOPE } from '@/core/keyboard/scopes';
import { useUserPreferencesStore } from '@/stores';
import { HotkeysDialog } from './HotkeysDialog';

jest.mock('next-intl', () => {
  const messages = jest.requireActual('@/i18n/messages/en').default;

  const resolve = (key: string): unknown =>
    key.split('.').reduce<unknown>((value, part) => {
      if (typeof value !== 'object' || value === null) {
        return undefined;
      }

      return (value as Record<string, unknown>)[part];
    }, messages);

  return {
    useTranslations: (namespace?: string) => (key: string) => {
      const scoped = namespace ? `${namespace}.${key}` : key;
      return (resolve(scoped) ?? resolve(`hotkeys.${key}`) ?? key) as string;
    },
  };
});

function RegisterTestHotkeys() {
  const hotkeys = useAppHotkeys();

  useHotkeys(
    Object.values(hotkeys)
      .filter((hotkey) => hotkey.scope !== SHORTS_HOTKEY_SCOPE)
      .map((hotkey) => ({
        hotkey,
        callback: () => undefined,
      })),
  );

  return null;
}

function RegisterDisabledShortsHotkeys() {
  const hotkeys = useAppHotkeys();

  useHotkeys(
    Object.values(hotkeys)
      .filter((hotkey) => hotkey.scope === SHORTS_HOTKEY_SCOPE)
      .map((hotkey) => ({
        hotkey,
        callback: () => undefined,
        options: { enabled: false },
      })),
  );

  return null;
}

function renderDialog({
  platform = 'mac',
  suspendCharacterKeys = false,
  hideUnavailableHotkeys = true,
  onOpenChange = jest.fn(),
}: {
  platform?: 'mac' | 'windows';
  suspendCharacterKeys?: boolean;
  hideUnavailableHotkeys?: boolean;
  onOpenChange?: jest.Mock;
} = {}) {
  useUserPreferencesStore.setState({
    hideUnavailableHotkeys,
    hotkeysEnabled: true,
    suspendCharacterKeys,
  });

  render(
    <HotkeysProvider
      appHotkeys={appHotkeys}
      defaultOptions={{ platform }}
      suspendCharacterKeys={suspendCharacterKeys}
    >
      <RegisterTestHotkeys />
      <HotkeysDialog open onOpenChange={onOpenChange} />
    </HotkeysProvider>,
  );

  return { onOpenChange };
}

function renderVideoDialog() {
  render(
    <HotkeysProvider
      appHotkeys={appHotkeys}
      defaultOptions={{ platform: 'mac' }}
    >
      <HotkeysProvider scope={SHORTS_HOTKEY_SCOPE} exclusive>
        <RegisterDisabledShortsHotkeys />
        <HotkeysDialog open onOpenChange={jest.fn()} />
      </HotkeysProvider>
    </HotkeysProvider>,
  );
}

describe('HotkeysDialog', () => {
  beforeAll(() => {
    // jsdom ships without `PointerEvent`, which Base UI's Switch uses when
    // dispatching its click with modifiers.
    if (typeof globalThis.PointerEvent === 'undefined') {
      class PointerEventPolyfill extends MouseEvent {
        pointerType: string;

        constructor(type: string, init: PointerEventInit = {}) {
          super(type, init);
          this.pointerType = init.pointerType ?? 'mouse';
        }
      }

      Object.defineProperty(globalThis, 'PointerEvent', {
        configurable: true,
        writable: true,
        value: PointerEventPolyfill,
      });
    }
  });

  beforeEach(() => {
    useUserPreferencesStore.setState({
      hideUnavailableHotkeys: true,
      hotkeysEnabled: true,
      suspendCharacterKeys: false,
    });
  });

  it('renders merged aliases with mac labels', () => {
    renderDialog({ platform: 'mac' });

    expect(screen.getByRole('dialog')).toBeVisible();
    expect(screen.getByText('Keyboard shortcuts')).toBeInTheDocument();
    expect(screen.getByText('F1')).toBeInTheDocument();
    expect(screen.getByText('?')).toBeInTheDocument();
    expect(screen.getByText('/')).toBeInTheDocument();
    expect(screen.getByText(/⌘\s*K/)).toBeInTheDocument();
    expect(screen.getAllByText('or').length).toBeGreaterThan(0);
    expect(screen.getByText('G then H')).toBeInTheDocument();
    expect(screen.getAllByText(/^G then [A-Z]$/).length).toBeGreaterThan(0);
    expect(screen.getByText('G then C')).toBeInTheDocument();
    expect(screen.getByText('G then E')).toBeInTheDocument();
    expect(screen.getByText('G then ,')).toBeInTheDocument();
    expect(screen.getByText('⌘ ,')).toBeInTheDocument();
  });

  it('switches to windows labels', () => {
    renderDialog({ platform: 'mac' });

    fireEvent.click(screen.getByRole('button', { name: 'Windows' }));

    expect(screen.getByText('Ctrl+K')).toBeInTheDocument();
    expect(screen.getByText('Ctrl+,')).toBeInTheDocument();
    expect(screen.queryByText(/⌘\s*K/)).not.toBeInTheDocument();
  });

  it('hides unavailable shortcuts and reveals them when the preference is off', () => {
    renderDialog({ suspendCharacterKeys: true });

    expect(screen.queryByText('Go to home')).not.toBeInTheDocument();
    expect(screen.queryByText('/')).not.toBeInTheDocument();
    expect(screen.getByText(/⌘\s*K/)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('switch', { name: 'Hide unavailable shortcuts' }),
    );

    expect(screen.getByText('Go to home')).toBeInTheDocument();
    expect(screen.getAllByText('Suspended').length).toBeGreaterThan(0);
  });

  it('marks only the suspended alias in a mixed row', () => {
    renderDialog({
      hideUnavailableHotkeys: false,
      suspendCharacterKeys: true,
    });

    expect(screen.getByText('/')).toHaveClass('line-through');
    expect(screen.getByText(/⌘\s*K/)).not.toHaveClass('line-through');
  });

  it('keeps the active surface shortcuts visible while the dialog is open', () => {
    renderVideoDialog();

    expect(screen.getAllByText('Video player').length).toBeGreaterThan(0);
    expect(screen.getByText('Play or pause')).toBeInTheDocument();
    expect(screen.getByText('Next short')).toBeInTheDocument();
    expect(screen.queryByText('Disabled')).not.toBeInTheDocument();
  });

  it('updates the accessibility preferences', () => {
    renderDialog();

    fireEvent.click(
      screen.getByRole('switch', { name: 'Enable keyboard shortcuts' }),
    );
    expect(useUserPreferencesStore.getState().hotkeysEnabled).toBe(false);

    fireEvent.click(
      screen.getByRole('switch', { name: 'Suspend single-key shortcuts' }),
    );
    expect(useUserPreferencesStore.getState().suspendCharacterKeys).toBe(true);

    fireEvent.click(
      screen.getByRole('switch', { name: 'Hide unavailable shortcuts' }),
    );
    expect(useUserPreferencesStore.getState().hideUnavailableHotkeys).toBe(
      false,
    );
  });

  it('closes through the dialog close button', () => {
    const { onOpenChange } = renderDialog();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange.mock.calls[0]?.[0]).toBe(false);
  });
});
