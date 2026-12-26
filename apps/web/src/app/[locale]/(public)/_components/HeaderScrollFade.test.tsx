/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { act, render } from '@testing-library/react';
import { registerRuntimeResource } from '@/platform/events/runtime-resources';
import { HeaderScrollFade } from './HeaderScrollFade';

const setScrollY = (value: number) => {
  Object.defineProperty(window, 'scrollY', {
    value,
    writable: true,
    configurable: true,
  });
};

const finishTransition = (element: Element) => {
  const event = new Event('transitionend', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'propertyName', { value: 'opacity' });
  element.dispatchEvent(event);
};

describe('HeaderScrollFade', () => {
  let frames: FrameRequestCallback[] = [];
  let releaseResource: (() => void) | null = null;

  beforeEach(() => {
    frames = [];
    jest
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback) => {
        frames.push(callback);
        return frames.length;
      });
    jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });

  afterEach(() => {
    releaseResource?.();
    releaseResource = null;
    setScrollY(0);
    jest.restoreAllMocks();
  });

  const flushFrames = () => {
    act(() => {
      const queued = frames;
      frames = [];
      for (const callback of queued) {
        callback(performance.now());
      }
    });
  };

  it('stays transparent at the top of the page', () => {
    const { container } = render(<HeaderScrollFade />);

    expect(container.firstChild).toHaveClass('opacity-0');
  });

  it('fades in once the page is scrolled', () => {
    const { container } = render(<HeaderScrollFade />);

    act(() => {
      setScrollY(240);
      window.dispatchEvent(new Event('scroll'));
    });

    expect(container.firstChild).toHaveClass('opacity-100');
  });

  it('fades out and unmounts while a high-priority runtime resource is active', () => {
    let release = () => {};
    const { container } = render(<HeaderScrollFade />);
    act(() => {
      setScrollY(240);
      window.dispatchEvent(new Event('scroll'));
    });
    expect(container.firstChild).toHaveClass('opacity-100');

    act(() => {
      release = registerRuntimeResource('egg-tower', {
        allocationPriority: 'high',
      });
      releaseResource = release;
    });
    expect(container.firstChild).toHaveClass('opacity-0');

    const backdrop = container.firstChild;
    if (backdrop && backdrop instanceof Element) {
      act(() => finishTransition(backdrop));
    }
    expect(container.firstChild).toBeNull();

    act(() => release());
    expect(container.firstChild).toHaveClass('opacity-0');

    flushFrames();
    flushFrames();

    expect(container.firstChild).toHaveClass('opacity-100');
  });
});
