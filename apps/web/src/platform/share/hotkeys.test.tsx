/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render } from '@testing-library/react';
import { HotkeysProvider } from '@/platform/keyboard';
import { useRuntimeStore } from '@/stores';
import { shareHotkeys } from './hotkeys-bindings';

const ShareBindings = shareHotkeys.Bindings;

function renderShare() {
  if (!ShareBindings) {
    throw new Error('Share bindings are missing');
  }

  render(
    <HotkeysProvider appHotkeys={shareHotkeys.definitions}>
      <ShareBindings hotkeys={shareHotkeys.definitions} />
    </HotkeysProvider>,
  );
}

describe('shareHotkeys', () => {
  beforeEach(() => {
    useRuntimeStore.setState({ shareModalData: { visible: false } });
    document.body.innerHTML = '';
    document.body.focus();
  });

  it('opens the share modal with Shift+S', () => {
    renderShare();

    fireEvent.keyDown(document, { key: 'S', shiftKey: true });

    expect(useRuntimeStore.getState().shareModalData.visible).toBe(true);
  });
});
