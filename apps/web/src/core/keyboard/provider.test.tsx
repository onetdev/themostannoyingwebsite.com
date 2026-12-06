/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import {
  detectPlatform,
  useAppHotkeys,
  useHotkeys,
} from '@tanstack/react-hotkeys';
import { fireEvent, render } from '@testing-library/react';
import { act } from 'react';
import { appHotkeys } from '@/app/bootstrap/hotkeys/registry';
import { useUserPreferencesStore } from '@/stores';
import { KeyboardProvider } from './provider';

function Harness({
  onCharacter,
  onFunction,
  onModifier,
}: {
  onCharacter: () => void;
  onFunction: () => void;
  onModifier: () => void;
}) {
  const hotkeys = useAppHotkeys();

  useHotkeys([
    { hotkey: hotkeys['search.focus.alt'], callback: onCharacter },
    { hotkey: hotkeys['search.focus'], callback: onModifier },
    { hotkey: hotkeys['help.open'], callback: onFunction },
  ]);

  return null;
}

describe('KeyboardProvider', () => {
  beforeEach(() => {
    useUserPreferencesStore.setState({
      hotkeysEnabled: true,
      suspendCharacterKeys: false,
    });
    document.body.innerHTML = '';
    document.body.focus();
  });

  afterEach(() => {
    useUserPreferencesStore.setState({
      hotkeysEnabled: true,
      suspendCharacterKeys: false,
    });
  });

  it('suspends the app scope when hotkeys are disabled', () => {
    const onFunction = jest.fn();
    const noop = jest.fn();

    render(
      <KeyboardProvider appHotkeys={appHotkeys}>
        <Harness onCharacter={noop} onFunction={onFunction} onModifier={noop} />
      </KeyboardProvider>,
    );

    fireEvent.keyDown(document, { key: 'F1' });
    expect(onFunction).toHaveBeenCalledTimes(1);

    act(() => {
      useUserPreferencesStore.setState({ hotkeysEnabled: false });
    });

    fireEvent.keyDown(document, { key: 'F1' });
    expect(onFunction).toHaveBeenCalledTimes(1);

    act(() => {
      useUserPreferencesStore.setState({ hotkeysEnabled: true });
    });

    fireEvent.keyDown(document, { key: 'F1' });
    expect(onFunction).toHaveBeenCalledTimes(2);
  });

  it('suspends character keys but keeps modifiers and function keys', () => {
    useUserPreferencesStore.setState({ suspendCharacterKeys: true });
    const onCharacter = jest.fn();
    const onFunction = jest.fn();
    const onModifier = jest.fn();

    render(
      <KeyboardProvider appHotkeys={appHotkeys}>
        <Harness
          onCharacter={onCharacter}
          onFunction={onFunction}
          onModifier={onModifier}
        />
      </KeyboardProvider>,
    );

    fireEvent.keyDown(document, { key: '/' });
    expect(onCharacter).not.toHaveBeenCalled();

    const modifier =
      detectPlatform() === 'mac' ? { metaKey: true } : { ctrlKey: true };
    fireEvent.keyDown(document, { key: 'k', ...modifier });
    expect(onModifier).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document, { key: 'F1' });
    expect(onFunction).toHaveBeenCalledTimes(1);
  });
});
