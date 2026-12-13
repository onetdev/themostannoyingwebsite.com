/**
 * @jest-environment jsdom
 */
import { act, renderHook } from '@testing-library/react';
import { useExperimentPreferencesStore } from '@/stores';
import { useNavigationHistoryClutter } from './useNavigationHistoryClutter';

describe('useNavigationHistoryClutter', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/en/search/?q=the');
    act(() => {
      useExperimentPreferencesStore.getState().setFlag('historySpam', true);
    });
  });

  afterEach(() => {
    act(() => {
      useExperimentPreferencesStore.getState().setFlag('historySpam', false);
    });
    jest.restoreAllMocks();
  });

  it('preserves the query string on every decoy history entry', () => {
    const pushState = jest.spyOn(window.history, 'pushState');

    renderHook(() => useNavigationHistoryClutter());

    expect(pushState.mock.calls.map(([, , url]) => url)).toEqual([
      '/en/search/?q=the#hey-back-nav-blocked-nyenyenye',
      '/en/search/?q=the#footer',
      '/en/search/?q=the#header',
      '/en/search/?q=the',
    ]);
  });
});
