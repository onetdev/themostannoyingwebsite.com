/**
 * @jest-environment jsdom
 */
import { act, renderHook } from '@testing-library/react';
import {
  completeNavigation,
  getNavigationProgressSnapshot,
} from '@/platform/navigation/progress/store';
import { useRouter } from './navigation';

jest.mock('./routing', () => ({ routing: {} }));

jest.mock('next-intl/navigation', () => {
  const router = {
    back: jest.fn(),
    forward: jest.fn(),
    prefetch: jest.fn(),
    push: jest.fn(),
    refresh: jest.fn(),
    replace: jest.fn(),
  };

  return {
    __mockRouter: router,
    createNavigation: () => ({
      Link: () => null,
      usePathname: () => '/en',
      useRouter: () => router,
    }),
  };
});

const mockRouter = (
  jest.requireMock('next-intl/navigation') as {
    __mockRouter: Record<
      'back' | 'forward' | 'prefetch' | 'push' | 'refresh' | 'replace',
      jest.Mock
    >;
  }
).__mockRouter;

describe('useRouter', () => {
  beforeEach(() => {
    completeNavigation();
    jest.clearAllMocks();
  });

  it('starts the progress bar on push', () => {
    const { result } = renderHook(() => useRouter());

    act(() => result.current.push('/en/articles'));

    expect(mockRouter.push).toHaveBeenCalledWith('/en/articles');
    expect(getNavigationProgressSnapshot().status).toBe('loading');
  });

  it('starts the progress bar on replace', () => {
    const { result } = renderHook(() => useRouter());

    act(() => result.current.replace('/en/plans'));

    expect(mockRouter.replace).toHaveBeenCalledWith('/en/plans');
    expect(getNavigationProgressSnapshot().status).toBe('loading');
  });

  it('leaves prefetch and refresh untouched', () => {
    const { result } = renderHook(() => useRouter());

    act(() => result.current.prefetch('/en/articles'));
    act(() => result.current.refresh());

    expect(mockRouter.prefetch).toHaveBeenCalledWith('/en/articles');
    expect(mockRouter.refresh).toHaveBeenCalled();
    expect(getNavigationProgressSnapshot().status).toBe('idle');
  });

  it('keeps the remaining router methods', () => {
    const { result } = renderHook(() => useRouter());

    expect(result.current.back).toBe(mockRouter.back);
    expect(result.current.forward).toBe(mockRouter.forward);
  });
});
