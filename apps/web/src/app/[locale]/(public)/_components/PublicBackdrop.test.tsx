/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { act, render, screen } from '@testing-library/react';
import { registerRuntimeResource } from '@/platform/events/runtime-resources';
import { useRuntimeStore } from '@/stores';
import { PublicBackdrop } from './PublicBackdrop';

const finishTransition = (element: Element, propertyName = 'opacity') => {
  const event = new Event('transitionend', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'propertyName', { value: propertyName });
  element.dispatchEvent(event);
};

describe('PublicBackdrop', () => {
  let frames: FrameRequestCallback[] = [];
  const releases: Array<() => void> = [];

  const track = (release: () => void) => {
    releases.push(release);
    return release;
  };

  beforeEach(() => {
    frames = [];
    jest
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback) => {
        frames.push(callback);
        return frames.length;
      });
    jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    useRuntimeStore.setState({ systemReducedMotion: false });
  });

  afterEach(() => {
    while (releases.length > 0) {
      releases.pop()?.();
    }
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

  it('renders the decorative aurora layers by default', () => {
    render(<PublicBackdrop />);

    expect(screen.getByTestId('public-backdrop')).toHaveClass('opacity-100');
    for (const blob of document.querySelectorAll('.aurora-blob')) {
      expect(blob).not.toHaveStyle({ animationPlayState: 'paused' });
    }
  });

  it('fades out and unmounts once transparent while high priority is active', () => {
    let release = () => {};
    render(<PublicBackdrop />);

    act(() => {
      release = track(
        registerRuntimeResource('egg-tower', {
          allocationPriority: 'high',
        }),
      );
    });

    const backdrop = screen.getByTestId('public-backdrop');
    expect(backdrop).toHaveAttribute('data-faded', 'true');
    expect(backdrop).toHaveClass('opacity-0');
    for (const blob of document.querySelectorAll('.aurora-blob')) {
      expect(blob).toHaveStyle({ animationPlayState: 'paused' });
    }

    act(() => finishTransition(backdrop));

    expect(screen.queryByTestId('public-backdrop')).not.toBeInTheDocument();

    act(() => release());
    expect(screen.getByTestId('public-backdrop')).toHaveClass('opacity-0');

    flushFrames();
    flushFrames();

    expect(screen.getByTestId('public-backdrop')).toHaveClass('opacity-100');
  });

  it('ignores low-priority resources', () => {
    let release = () => {};
    render(<PublicBackdrop />);

    act(() => {
      release = track(registerRuntimeResource('audio'));
    });

    expect(screen.getByTestId('public-backdrop')).toHaveClass('opacity-100');
    expect(screen.getByTestId('public-backdrop')).not.toHaveAttribute(
      'data-faded',
    );
    expect(screen.getByTestId('public-backdrop')).not.toHaveClass('opacity-0');

    act(() => release());
  });

  it('ignores unrelated transitionend events', () => {
    let release = () => {};
    render(<PublicBackdrop />);

    act(() => {
      release = track(
        registerRuntimeResource('egg-tower', {
          allocationPriority: 'high',
        }),
      );
    });
    const backdrop = screen.getByTestId('public-backdrop');

    expect(backdrop).toHaveAttribute('data-faded', 'true');

    // A child's transition (the blobs) must not trigger the unmount.
    act(() => {
      const blob = backdrop.querySelector('.aurora-blob');
      if (blob) {
        finishTransition(blob);
      }
    });
    expect(screen.getByTestId('public-backdrop')).toBeInTheDocument();

    // A different property on the wrapper must not trigger it either.
    act(() => finishTransition(backdrop, 'transform'));
    expect(screen.getByTestId('public-backdrop')).toBeInTheDocument();

    act(() => release());
    expect(screen.getByTestId('public-backdrop')).toBeInTheDocument();
  });

  it('unmounts through its timeout fallback if transitionend never fires', () => {
    jest.useFakeTimers();
    let release = () => {};
    render(<PublicBackdrop />);

    act(() => {
      release = track(
        registerRuntimeResource('egg-tower', {
          allocationPriority: 'high',
        }),
      );
    });
    expect(screen.getByTestId('public-backdrop')).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(400);
    });
    expect(screen.queryByTestId('public-backdrop')).not.toBeInTheDocument();

    act(() => release());
    jest.useRealTimers();
  });

  it('unmounts and remounts immediately under reduced motion', () => {
    let release = () => {};
    useRuntimeStore.setState({ systemReducedMotion: true });
    render(<PublicBackdrop />);

    act(() => {
      release = track(
        registerRuntimeResource('egg-tower', {
          allocationPriority: 'high',
        }),
      );
    });
    expect(screen.queryByTestId('public-backdrop')).not.toBeInTheDocument();

    act(() => release());
    expect(screen.getByTestId('public-backdrop')).toHaveClass('opacity-100');
  });
});
