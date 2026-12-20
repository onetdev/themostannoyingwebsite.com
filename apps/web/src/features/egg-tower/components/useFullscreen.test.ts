/**
 * @jest-environment jsdom
 */
import { act, renderHook } from '@testing-library/react';
import { useFullscreen } from './useFullscreen';

function mockFullscreen(target: HTMLElement) {
  let current: Element | null = null;
  const requestFullscreen = jest.fn(async () => {
    current = target;
    document.dispatchEvent(new Event('fullscreenchange'));
  });
  const exitFullscreen = jest.fn(async () => {
    current = null;
    document.dispatchEvent(new Event('fullscreenchange'));
  });
  Object.defineProperty(target, 'requestFullscreen', {
    configurable: true,
    value: requestFullscreen,
  });
  Object.defineProperty(document, 'fullscreenElement', {
    configurable: true,
    get: () => current,
  });
  Object.defineProperty(document, 'exitFullscreen', {
    configurable: true,
    value: exitFullscreen,
  });
  return {
    requestFullscreen,
    exitFullscreen,
    setCurrent(value: Element | null) {
      current = value;
    },
  };
}

describe('useFullscreen', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('requests fullscreen on the target element and tracks native changes', async () => {
    const target = document.createElement('div');
    const controls = mockFullscreen(target);
    const ref = { current: target };
    const { result } = renderHook(() => useFullscreen(ref));

    expect(result.current.isFullscreen).toBe(false);
    act(() => result.current.toggleFullscreen());
    expect(controls.requestFullscreen).toHaveBeenCalledTimes(1);
    await act(async () => {});
    expect(result.current.isFullscreen).toBe(true);

    // Esc exits fullscreen natively; the hook observes `fullscreenchange`.
    act(() => {
      controls.setCurrent(null);
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    expect(result.current.isFullscreen).toBe(false);
  });

  it('exits fullscreen when another element is currently fullscreen', () => {
    const target = document.createElement('div');
    const controls = mockFullscreen(target);
    controls.setCurrent(document.body);
    const ref = { current: target };
    const { result } = renderHook(() => useFullscreen(ref));

    act(() => result.current.toggleFullscreen());
    expect(controls.exitFullscreen).toHaveBeenCalledTimes(1);
  });
});
