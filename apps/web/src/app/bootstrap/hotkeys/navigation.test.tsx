/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render } from '@testing-library/react';
import { HotkeysProvider } from '@/core/keyboard';
import { navigationHotkeys } from './navigation-bindings';

const mockRouter = { push: jest.fn() };

jest.mock('@/core/i18n/navigation', () => ({
  useRouter: () => mockRouter,
}));

const NavigationBindings = navigationHotkeys.Bindings;

function renderNavigation() {
  if (!NavigationBindings) {
    throw new Error('Navigation bindings are missing');
  }

  render(
    <HotkeysProvider
      appHotkeys={navigationHotkeys.definitions}
      defaultOptions={{ platform: 'windows' }}
    >
      <NavigationBindings hotkeys={navigationHotkeys.definitions} />
    </HotkeysProvider>,
  );
}

function press(key: string, init: KeyboardEventInit = {}) {
  fireEvent.keyDown(document, { key, ...init });
}

describe('navigationHotkeys', () => {
  beforeEach(() => {
    mockRouter.push.mockClear();
    document.body.innerHTML = '';
    document.body.focus();
  });

  it.each([
    ['G', 'H', '/'],
    ['G', 'A', '/articles'],
    ['G', 'S', '/shorts'],
    ['G', 'P', '/plans'],
    ['G', 'D', '/donate'],
    ['G', 'V', '/virgin'],
    ['G', 'C', '/contact'],
    ['G', 'E', '/games/egg-tower'],
  ])('navigates with %s then %s to %s', (first, second, path) => {
    renderNavigation();

    press(first);
    press(second);

    expect(mockRouter.push).toHaveBeenCalledWith(path);
  });

  it('opens settings with Mod+, and G then comma', () => {
    renderNavigation();

    press(',', { ctrlKey: true });
    expect(mockRouter.push).toHaveBeenCalledWith('/settings');

    mockRouter.push.mockClear();
    press('G');
    press(',');

    expect(mockRouter.push).toHaveBeenCalledWith('/settings');
  });

  it('opens achievements with Shift+A', () => {
    renderNavigation();

    press('A', { shiftKey: true });

    expect(mockRouter.push).toHaveBeenCalledWith('/achievements');
  });

  it('ignores navigation while an overlay is open', () => {
    renderNavigation();
    const overlay = document.createElement('div');
    overlay.dataset.slot = 'dialog-content';
    document.body.append(overlay);

    press('G');
    press('H');

    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});
