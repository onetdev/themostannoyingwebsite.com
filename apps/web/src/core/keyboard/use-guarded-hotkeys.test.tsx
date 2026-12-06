/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render } from '@testing-library/react';
import { defineAppHotkeys, HotkeysProvider } from './facade';
import { useGuardedHotkeys } from './use-guarded-hotkeys';

const appHotkeys = defineAppHotkeys({
  'test.action': { hotkey: 'F9' },
});

function Harness({ callback }: { callback: () => void }) {
  useGuardedHotkeys([{ hotkey: appHotkeys['test.action'], callback }]);
  return null;
}

function renderHarness(callback: () => void) {
  render(
    <HotkeysProvider appHotkeys={appHotkeys}>
      <Harness callback={callback} />
    </HotkeysProvider>,
  );
}

function press(key: string) {
  fireEvent.keyDown(document, { key });
}

describe('useGuardedHotkeys', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.body.focus();
  });

  it('fires when no overlay owns the keyboard', () => {
    const callback = jest.fn();
    renderHarness(callback);

    press('F9');

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('skips the callback when an overlay owns the keyboard', () => {
    const callback = jest.fn();
    renderHarness(callback);
    const overlay = document.createElement('div');
    overlay.dataset.slot = 'dialog-content';
    document.body.append(overlay);

    press('F9');

    expect(callback).not.toHaveBeenCalled();
  });
});
