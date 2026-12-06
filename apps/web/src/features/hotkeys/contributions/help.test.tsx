/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render } from '@testing-library/react';
import { HotkeysProvider } from '@/core/keyboard';
import { useRuntimeStore } from '@/stores';
import { helpHotkeys } from './help-bindings';

const HelpBindings = helpHotkeys.Bindings;

function renderHelp() {
  if (!HelpBindings) {
    throw new Error('Help bindings are missing');
  }

  render(
    <HotkeysProvider appHotkeys={helpHotkeys.definitions}>
      <HelpBindings hotkeys={helpHotkeys.definitions} />
    </HotkeysProvider>,
  );
}

function press(key: string, init: KeyboardEventInit = {}) {
  fireEvent.keyDown(document, { key, ...init });
}

describe('helpHotkeys', () => {
  beforeEach(() => {
    useRuntimeStore.setState({ hotkeysModal: { visible: false } });
    document.body.innerHTML = '';
    document.body.focus();
  });

  it('opens the dialog with F1 and ?', () => {
    renderHelp();

    press('F1');
    expect(useRuntimeStore.getState().hotkeysModal.visible).toBe(true);

    useRuntimeStore.setState({ hotkeysModal: { visible: false } });
    press('?');
    expect(useRuntimeStore.getState().hotkeysModal.visible).toBe(true);
  });

  it('ignores the shortcut while an overlay is open', () => {
    renderHelp();
    const overlay = document.createElement('div');
    overlay.dataset.slot = 'dialog-content';
    document.body.append(overlay);

    press('F1');

    expect(useRuntimeStore.getState().hotkeysModal.visible).toBe(false);
  });
});
