/**
 * @jest-environment jsdom
 */
import { act, renderHook } from '@testing-library/react';
import { createInitialState, type GameState } from '../game';
import { useAchievementTracker } from './useAchievementTracker';

const mockEmit = jest.fn();
jest.mock('@/platform/events/event-bus', () => ({
  emit: (...args: unknown[]) => mockEmit(...args),
}));

const mockPlay = jest.fn();
jest.mock('../audio', () => ({
  sfx: { play: (...args: unknown[]) => mockPlay(...args) },
}));

function withAutomation(
  base: GameState,
  automation: Partial<GameState['automation']>,
): GameState {
  return {
    ...base,
    automation: { ...base.automation, ...automation },
  };
}

describe('useAchievementTracker', () => {
  beforeEach(() => {
    mockEmit.mockReset();
    mockPlay.mockReset();
  });

  it('unlocks full-crew with the five hired roles and does not require the cat or harvester', () => {
    const initial = createInitialState();
    const { result } = renderHook(() => useAchievementTracker(initial));

    act(() => {
      result.current.sync(
        withAutomation(initial, {
          autoCollector: true,
          autoCook: true,
          marketRunner: true,
          autoTrash: true,
          feeder: true,
        }),
      );
    });

    expect(mockEmit).toHaveBeenCalledWith('egg-tower:achievement', {
      kind: 'full-crew',
    });
    expect(mockPlay).toHaveBeenCalledWith('achievement-unlock');
  });

  it('does not unlock full-crew without the caretaker', () => {
    const initial = createInitialState();
    const { result } = renderHook(() => useAchievementTracker(initial));

    act(() => {
      result.current.sync(
        withAutomation(initial, {
          autoCollector: true,
          autoCook: true,
          marketRunner: true,
          autoTrash: true,
          cat: true,
          harvester: true,
        }),
      );
    });

    expect(mockEmit).not.toHaveBeenCalledWith('egg-tower:achievement', {
      kind: 'full-crew',
    });
  });

  it('does not emit achievements on a cheated save', () => {
    const initial = createInitialState();
    const { result } = renderHook(() => useAchievementTracker(initial));

    act(() => {
      result.current.sync({
        ...withAutomation(initial, {
          autoCollector: true,
          autoCook: true,
          marketRunner: true,
          autoTrash: true,
        }),
        cheats: { ...initial.cheats, cheated: true },
      });
    });

    expect(mockEmit).not.toHaveBeenCalled();
    expect(mockPlay).not.toHaveBeenCalled();
  });
});
