/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { appHotkeys } from '@/app/bootstrap/hotkeys/registry';
import { HotkeysProvider } from '@/platform/keyboard';
import { SHORTS_HOTKEY_SCOPE } from '@/platform/keyboard/scopes';
import { useRuntimeStore } from '@/stores';
import {
  type ShortsHotkeyActions,
  useShortsHotkeys,
} from './use-shorts-hotkeys';

function Harness({ actions }: { actions: ShortsHotkeyActions }) {
  useShortsHotkeys(actions);
  return null;
}

function renderHotkeys(overrides: Partial<ShortsHotkeyActions> = {}) {
  const actions: ShortsHotkeyActions = {
    activeVideo: null,
    close: jest.fn(),
    next: jest.fn(),
    playVideo: jest.fn().mockResolvedValue(undefined),
    previous: jest.fn(),
    setAutoplayBlocked: jest.fn(),
    setMuted: jest.fn(),
    toggleCaptions: jest.fn(),
    toggleFullscreen: jest.fn().mockResolvedValue(undefined),
    toggleMute: jest.fn(),
    togglePlay: jest.fn(),
    ...overrides,
  };

  render(
    <HotkeysProvider
      appHotkeys={appHotkeys}
      scope={SHORTS_HOTKEY_SCOPE}
      exclusive
    >
      <Harness actions={actions} />
    </HotkeysProvider>,
  );

  return actions;
}

function press(key: string, init: KeyboardEventInit = {}) {
  fireEvent.keyDown(document, { key, ...init });
}

function makeVideo() {
  const video = document.createElement('video');
  video.play = jest.fn().mockResolvedValue(undefined);
  video.pause = jest.fn();
  Object.defineProperty(video, 'duration', {
    configurable: true,
    value: 60,
  });
  video.currentTime = 20;
  video.volume = 0.5;
  video.muted = false;
  return video;
}

describe('useShortsHotkeys', () => {
  beforeEach(() => {
    useRuntimeStore.setState({ hotkeysModal: { visible: false } });
    document.body.innerHTML = '';
    document.body.focus();
  });

  afterEach(() => {
    Reflect.deleteProperty(document, 'fullscreenElement');
    Reflect.deleteProperty(document, 'exitFullscreen');
  });

  it('navigates the feed with arrow keys', () => {
    const actions = renderHotkeys();

    press('ArrowDown');
    expect(actions.next).toHaveBeenCalledTimes(1);

    press('ArrowUp');
    expect(actions.previous).toHaveBeenCalledTimes(1);
  });

  it('keeps arrow navigation working while a control is focused', () => {
    const button = document.createElement('button');
    document.body.append(button);
    button.focus();
    const actions = renderHotkeys();

    fireEvent.keyDown(button, { key: 'ArrowDown', bubbles: true });

    expect(actions.next).toHaveBeenCalledTimes(1);
    button.remove();
  });

  it('seeks and changes volume from the active clip', () => {
    const video = makeVideo();
    renderHotkeys({ activeVideo: video });

    press('j');
    expect(video.currentTime).toBe(10);

    press('l');
    expect(video.currentTime).toBe(20);

    press('ArrowLeft');
    expect(video.currentTime).toBe(15);

    press('ArrowRight');
    expect(video.currentTime).toBe(20);

    press('ArrowUp', { shiftKey: true });
    expect(video.volume).toBeCloseTo(0.6);

    press('ArrowDown', { shiftKey: true });
    expect(video.volume).toBeCloseTo(0.5);
  });

  it('routes playback and player actions', () => {
    const actions = renderHotkeys({ activeVideo: makeVideo() });

    press('m');
    expect(actions.toggleMute).toHaveBeenCalledTimes(1);

    press('c');
    expect(actions.toggleCaptions).toHaveBeenCalledTimes(1);

    press('f');
    expect(actions.toggleFullscreen).toHaveBeenCalledTimes(1);

    press('n');
    expect(actions.next).toHaveBeenCalledTimes(1);

    press('p');
    expect(actions.previous).toHaveBeenCalledTimes(1);

    press('Escape');
    expect(actions.close).toHaveBeenCalledTimes(1);
  });

  it('opens the help dialog with F1', () => {
    renderHotkeys();

    press('F1');

    expect(useRuntimeStore.getState().hotkeysModal.visible).toBe(true);
  });

  it('opens the help dialog with ?', () => {
    renderHotkeys();

    press('?');

    expect(useRuntimeStore.getState().hotkeysModal.visible).toBe(true);
  });

  it('exits fullscreen before opening the help dialog', async () => {
    const exitFullscreen = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      value: document.body,
    });
    Object.defineProperty(document, 'exitFullscreen', {
      configurable: true,
      value: exitFullscreen,
    });

    renderHotkeys();

    press('F1');

    await waitFor(() => expect(exitFullscreen).toHaveBeenCalledTimes(1));
    expect(useRuntimeStore.getState().hotkeysModal.visible).toBe(true);
  });

  it('leaves arrows and Escape to the help dialog', () => {
    useRuntimeStore.setState({ hotkeysModal: { visible: true } });
    const actions = renderHotkeys({ activeVideo: makeVideo() });

    press('ArrowDown');
    expect(actions.next).not.toHaveBeenCalled();

    press('Escape');
    expect(actions.close).not.toHaveBeenCalled();
  });

  it('keeps play/pause available while the help dialog is open', () => {
    useRuntimeStore.setState({ hotkeysModal: { visible: true } });
    const actions = renderHotkeys({ activeVideo: makeVideo() });

    press(' ');
    expect(actions.togglePlay).toHaveBeenCalledTimes(1);
  });

  it('re-enables shortcuts after the help dialog closes', () => {
    useRuntimeStore.setState({ hotkeysModal: { visible: true } });
    const actions = renderHotkeys();

    press('ArrowDown');
    expect(actions.next).not.toHaveBeenCalled();

    act(() => {
      useRuntimeStore.setState({ hotkeysModal: { visible: false } });
    });

    press('ArrowDown');
    expect(actions.next).toHaveBeenCalledTimes(1);
  });

  it('ignores shortcuts while a dialog is open', () => {
    const actions = renderHotkeys();
    const dialog = document.createElement('div');
    dialog.dataset.slot = 'dialog-content';
    document.body.append(dialog);

    press('ArrowDown');

    expect(actions.next).not.toHaveBeenCalled();
  });

  it('ignores shortcuts inside the comments panel', () => {
    const actions = renderHotkeys();
    const panel = document.createElement('div');
    panel.setAttribute('data-comments-panel', '');
    const control = document.createElement('button');
    panel.append(control);
    document.body.append(panel);
    control.focus();

    fireEvent.keyDown(control, { key: 'ArrowDown', bubbles: true });

    expect(actions.next).not.toHaveBeenCalled();
  });
});
