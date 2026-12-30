/**
 * @jest-environment jsdom
 */
import { fireEvent, renderHook } from '@testing-library/react';
import type { RefObject } from 'react';
import { useFullscreenHotkey } from './useFullscreenHotkey';

function makeTarget() {
  const target = document.createElement('div');
  const requestFullscreen = jest.fn();
  target.requestFullscreen = requestFullscreen;
  document.body.append(target);
  return { target, targetRef: { current: target } as RefObject<HTMLElement> };
}

describe('useFullscreenHotkey', () => {
  const originalFullscreenEnabled = document.fullscreenEnabled;

  beforeEach(() => {
    Object.defineProperty(document, 'fullscreenEnabled', {
      configurable: true,
      value: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(document, 'fullscreenEnabled', {
      configurable: true,
      value: originalFullscreenEnabled,
    });
    document.body.innerHTML = '';
  });

  it('toggles fullscreen for G while focus is inside the game target', () => {
    const { target, targetRef } = makeTarget();
    const onToggle = jest.fn();
    renderHook(() =>
      useFullscreenHotkey({ targetRef, enabled: true, onToggle }),
    );

    fireEvent.keyDown(target, { key: 'g' });
    expect(onToggle).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'g' });
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('ignores G while the game is blocked by a drawer', () => {
    const { target, targetRef } = makeTarget();
    const onToggle = jest.fn();
    renderHook(() =>
      useFullscreenHotkey({
        targetRef,
        enabled: true,
        isBlocked: () => true,
        onToggle,
      }),
    );

    fireEvent.keyDown(target, { key: 'g' });
    expect(onToggle).not.toHaveBeenCalled();
  });
});
