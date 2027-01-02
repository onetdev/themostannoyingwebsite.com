/**
 * @jest-environment jsdom
 */
import { act, renderHook } from '@testing-library/react';
import type { RefObject } from 'react';
import { uiConfig } from '#/config';
import { createInitialState, type GameState } from '#/game';
import { type HudSyncOptions, useHudSync } from './useHudSync';

function makeStateRef(): RefObject<GameState> {
  return { current: createInitialState() };
}

function baseOptions(
  stateRef: RefObject<GameState>,
  overrides: Partial<HudSyncOptions> = {},
): HudSyncOptions {
  return {
    isHydrated: true,
    stateRef,
    syncAchievements: jest.fn(),
    onHudSnapshot: jest.fn(),
    onPersist: jest.fn(),
    hasStoreChanged: () => true,
    ...overrides,
  };
}

describe('useHudSync', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('commits to the store on the persistence cadence', () => {
    const stateRef = makeStateRef();
    const onPersist = jest.fn();
    renderHook(() => useHudSync(baseOptions(stateRef, { onPersist })));

    act(() => {
      jest.advanceTimersByTime(uiConfig.persistIntervalMs - 1);
    });
    expect(onPersist).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    // The poll tick that crosses the threshold commits on its next firing.
    act(() => {
      jest.advanceTimersByTime(uiConfig.hudUpdateIntervalMs);
    });
    expect(onPersist).toHaveBeenCalledTimes(1);
  });

  it('keeps the persistence timer alive across callback identity changes', () => {
    const stateRef = makeStateRef();
    const onPersist = jest.fn();
    const { rerender } = renderHook(
      ({ tick }: { tick: number }) => {
        void tick;
        return useHudSync(
          baseOptions(stateRef, {
            onPersist,
            // New function identity on every render, as in the game shell.
            hasStoreChanged: () => true,
          }),
        );
      },
      { initialProps: { tick: 0 } },
    );

    // Re-render at the HUD snapshot cadence for longer than the commit window.
    const renders = Math.ceil(uiConfig.persistIntervalMs / 100) + 1;
    for (let tick = 1; tick <= renders; tick++) {
      act(() => {
        jest.advanceTimersByTime(100);
      });
      rerender({ tick });
    }

    expect(onPersist).toHaveBeenCalled();
  });

  it('skips the commit when the store already holds the snapshot', () => {
    const stateRef = makeStateRef();
    const onPersist = jest.fn();
    renderHook(() =>
      useHudSync(
        baseOptions(stateRef, {
          onPersist,
          hasStoreChanged: () => false,
        }),
      ),
    );

    act(() => {
      jest.advanceTimersByTime(uiConfig.persistIntervalMs + 500);
    });
    expect(onPersist).not.toHaveBeenCalled();
  });
});
