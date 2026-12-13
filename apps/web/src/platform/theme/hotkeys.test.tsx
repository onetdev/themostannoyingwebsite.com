/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render } from '@testing-library/react';
import { HotkeysProvider } from '@/platform/keyboard';
import { themeHotkeys } from './hotkeys-bindings';

const mockSetTheme = jest.fn();
let mockTheme: AppTheme | undefined = 'system';

jest.mock(
  '@wrksz/themes/client',
  () => ({
    useTheme: () => ({ theme: mockTheme, setTheme: mockSetTheme }),
  }),
  // The package only ships an `import` export condition, which Jest's CJS
  // resolver cannot match; the mock is virtual so no disk module is required.
  { virtual: true },
);

const ThemeBindings = themeHotkeys.Bindings;

function renderTheme() {
  if (!ThemeBindings) {
    throw new Error('Theme bindings are missing');
  }

  render(
    <HotkeysProvider appHotkeys={themeHotkeys.definitions}>
      <ThemeBindings hotkeys={themeHotkeys.definitions} />
    </HotkeysProvider>,
  );
}

describe('themeHotkeys', () => {
  beforeEach(() => {
    mockTheme = 'system';
    mockSetTheme.mockClear();
    document.body.innerHTML = '';
    document.body.focus();
  });

  it('cycles the theme with Shift+T', () => {
    renderTheme();

    fireEvent.keyDown(document, { key: 'T', shiftKey: true });

    expect(mockSetTheme).toHaveBeenCalledWith('light');
  });
});
