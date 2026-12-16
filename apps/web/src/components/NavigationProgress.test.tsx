/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { act, cleanup, render, screen } from '@testing-library/react';
import { usePathname } from 'next/navigation';
import {
  completeNavigation,
  getNavigationProgressSnapshot,
} from '@/platform/navigation/progress/store';
import { NavigationProgress } from './NavigationProgress';

jest.mock('next/navigation', () => ({
  usePathname: jest.fn(() => '/en/articles'),
  useSearchParams: jest.fn(() => new URLSearchParams()),
}));

const mockUsePathname = usePathname as jest.MockedFunction<typeof usePathname>;

const clickAnchor = (href: string) => {
  const anchor = document.createElement('a');
  anchor.href = href;
  document.body.append(anchor);
  anchor.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
  );
  anchor.remove();
};

const phase = () =>
  screen.getByTestId('navigation-progress').getAttribute('data-phase');

describe('NavigationProgress', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    completeNavigation();
    mockUsePathname.mockReturnValue('/en/articles');
  });

  afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    window.history.replaceState({}, '', '/');
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('renders idle on first paint', () => {
    render(<NavigationProgress />);

    expect(phase()).toBe('idle');
  });

  it('waits before showing, then trickles', () => {
    render(<NavigationProgress />);

    act(() => clickAnchor('/en/about'));
    expect(phase()).toBe('pending');

    act(() => jest.advanceTimersByTime(150));
    expect(phase()).toBe('pending');

    act(() => jest.advanceTimersByTime(100));
    expect(phase()).toBe('trickling');
  });

  it('never flashes for a navigation that finishes within the delay', () => {
    render(<NavigationProgress />);

    act(() => clickAnchor('/en/about'));
    act(() => jest.advanceTimersByTime(50));
    act(() => completeNavigation());
    act(() => jest.advanceTimersByTime(200));

    expect(phase()).toBe('idle');
  });

  it('snaps to full on a route change, then fades out', () => {
    const { rerender } = render(<NavigationProgress />);

    act(() => clickAnchor('/en/about'));
    act(() => jest.advanceTimersByTime(250));
    expect(phase()).toBe('trickling');

    mockUsePathname.mockReturnValue('/en/about');
    rerender(<NavigationProgress />);
    expect(phase()).toBe('completing');

    act(() => jest.advanceTimersByTime(200));
    expect(phase()).toBe('fading');

    act(() => jest.advanceTimersByTime(200));
    expect(phase()).toBe('idle');
  });

  it('ignores external links', () => {
    render(<NavigationProgress />);

    act(() => clickAnchor('https://example.com/articles'));
    act(() => jest.advanceTimersByTime(250));

    expect(phase()).toBe('idle');
  });

  it('gives up on a navigation that never completes', () => {
    render(<NavigationProgress />);

    act(() => clickAnchor('/en/about'));
    act(() => jest.advanceTimersByTime(250));
    expect(phase()).toBe('trickling');

    act(() => jest.advanceTimersByTime(10_000));
    expect(getNavigationProgressSnapshot().status).toBe('idle');

    act(() => jest.advanceTimersByTime(200));
    act(() => jest.advanceTimersByTime(200));
    act(() => jest.advanceTimersByTime(200));
    expect(phase()).toBe('idle');
  });

  it('starts on browser back/forward', () => {
    render(<NavigationProgress />);

    window.history.pushState({}, '', '/en/about');
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    act(() => jest.advanceTimersByTime(250));

    expect(phase()).toBe('trickling');
  });
});
