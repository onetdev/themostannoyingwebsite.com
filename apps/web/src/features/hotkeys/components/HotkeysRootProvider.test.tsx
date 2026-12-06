/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { useHotkey } from '@tanstack/react-hotkeys';
import { fireEvent, render } from '@testing-library/react';
import { act } from 'react';
import { defineAppHotkeys } from '@/core/keyboard';
import { useUserPreferencesStore } from '@/stores';
import { HotkeysRootProvider } from './HotkeysRootProvider';

const appHotkeys = defineAppHotkeys({});

function Harness({ onFire }: { onFire: () => void }) {
  useHotkey('F1', onFire);
  return null;
}

describe('HotkeysRootProvider', () => {
  beforeEach(() => {
    useUserPreferencesStore.setState({
      hotkeysEnabled: true,
      suspendCharacterKeys: false,
    });
  });

  afterEach(() => {
    useUserPreferencesStore.setState({
      hotkeysEnabled: true,
      suspendCharacterKeys: false,
    });
  });

  it('suspends the app scope when hotkeys are disabled', () => {
    const onFire = jest.fn();

    render(
      <HotkeysRootProvider appHotkeys={appHotkeys}>
        <Harness onFire={onFire} />
      </HotkeysRootProvider>,
    );

    fireEvent.keyDown(document, { key: 'F1' });
    expect(onFire).toHaveBeenCalledTimes(1);

    act(() => {
      useUserPreferencesStore.setState({ hotkeysEnabled: false });
    });

    fireEvent.keyDown(document, { key: 'F1' });
    expect(onFire).toHaveBeenCalledTimes(1);

    act(() => {
      useUserPreferencesStore.setState({ hotkeysEnabled: true });
    });

    fireEvent.keyDown(document, { key: 'F1' });
    expect(onFire).toHaveBeenCalledTimes(2);
  });
});
