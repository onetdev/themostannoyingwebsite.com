import {
  completeNavigation,
  getNavigationProgressServerSnapshot,
  getNavigationProgressSnapshot,
  startNavigation,
  subscribeToNavigationProgress,
} from './store';

describe('navigation progress store', () => {
  beforeEach(() => {
    completeNavigation();
  });

  it('starts idle', () => {
    expect(getNavigationProgressSnapshot().status).toBe('idle');
    expect(getNavigationProgressServerSnapshot().status).toBe('idle');
  });

  it('starts and completes a navigation', () => {
    startNavigation();

    expect(getNavigationProgressSnapshot().status).toBe('loading');

    completeNavigation();

    expect(getNavigationProgressSnapshot().status).toBe('idle');
  });

  it('increments the navigation id on every start so animations restart', () => {
    const initialId = getNavigationProgressSnapshot().navigationId;

    startNavigation();
    expect(getNavigationProgressSnapshot().navigationId).toBe(initialId + 1);

    startNavigation();
    expect(getNavigationProgressSnapshot().navigationId).toBe(initialId + 2);
  });

  it('keeps the navigation id when completing', () => {
    startNavigation();
    const { navigationId } = getNavigationProgressSnapshot();

    completeNavigation();

    expect(getNavigationProgressSnapshot().navigationId).toBe(navigationId);
  });

  it('notifies subscribers only for real transitions', () => {
    const listener = jest.fn();
    const unsubscribe = subscribeToNavigationProgress(listener);

    completeNavigation();
    expect(listener).not.toHaveBeenCalled();

    startNavigation();
    startNavigation();
    completeNavigation();
    expect(listener).toHaveBeenCalledTimes(3);

    unsubscribe();
    startNavigation();
    expect(listener).toHaveBeenCalledTimes(3);
  });
});
