/**
 * @jest-environment jsdom
 */
import { act, renderHook } from '@testing-library/react';
import {
  registerRuntimeResource,
  useHasActiveRuntimeResource,
  useHasHighPriorityResource,
  useRuntimeResourceRegistration,
} from './runtime-resources';

const mockEmit = jest.fn();
jest.mock('@/platform/events/event-bus', () => ({
  emit: (...args: unknown[]) => mockEmit(...args),
}));

function priorityOf(
  name: string,
  priority: RuntimeAllocationPriority = 'low',
): () => void {
  return registerRuntimeResource(name, { allocationPriority: priority });
}

describe('runtime resource registry', () => {
  const releases: Array<() => void> = [];
  let warnSpy: jest.SpyInstance;

  const register = (
    name: string,
    priority: RuntimeAllocationPriority = 'low',
  ) => {
    const release = priorityOf(name, priority);
    releases.push(release);
    return release;
  };

  beforeEach(() => {
    mockEmit.mockReset();
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    while (releases.length > 0) {
      releases.pop()?.();
    }
    mockEmit.mockReset();
    warnSpy.mockRestore();
  });

  it('emits active and inactive events defaulting to low priority', () => {
    const release = register('audio');

    expect(mockEmit).toHaveBeenCalledTimes(1);
    expect(mockEmit).toHaveBeenCalledWith('runtime:resource-active', {
      name: 'audio',
      allocationPriority: 'low',
    });

    release();

    expect(mockEmit).toHaveBeenCalledTimes(2);
    expect(mockEmit).toHaveBeenLastCalledWith('runtime:resource-inactive', {
      name: 'audio',
      allocationPriority: 'low',
    });
  });

  it('accepts high allocation priority', () => {
    const release = register('egg-tower', 'high');

    expect(mockEmit).toHaveBeenCalledWith('runtime:resource-active', {
      name: 'egg-tower',
      allocationPriority: 'high',
    });

    release();

    expect(mockEmit).toHaveBeenLastCalledWith('runtime:resource-inactive', {
      name: 'egg-tower',
      allocationPriority: 'high',
    });
  });

  it('ref-counts repeated registrations of the same name and warns', () => {
    const releaseFirst = register('egg-tower');
    const releaseSecond = register('egg-tower');

    expect(mockEmit).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0]?.[0]).toContain('egg-tower');

    releaseFirst();
    expect(mockEmit).toHaveBeenCalledTimes(1);

    releaseSecond();
    expect(mockEmit).toHaveBeenCalledTimes(2);
    expect(mockEmit).toHaveBeenLastCalledWith('runtime:resource-inactive', {
      name: 'egg-tower',
      allocationPriority: 'low',
    });
  });

  it('escalates to the highest active priority and downgrades on release', () => {
    const releaseLow = register('egg-tower', 'low');
    const releaseHigh = register('egg-tower', 'high');

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(mockEmit).toHaveBeenLastCalledWith('runtime:resource-active', {
      name: 'egg-tower',
      allocationPriority: 'high',
    });

    releaseHigh();

    expect(mockEmit).toHaveBeenLastCalledWith('runtime:resource-active', {
      name: 'egg-tower',
      allocationPriority: 'low',
    });

    releaseLow();

    expect(mockEmit).toHaveBeenLastCalledWith('runtime:resource-inactive', {
      name: 'egg-tower',
      allocationPriority: 'low',
    });
  });

  it('keeps high priority while another high registration remains', () => {
    const releaseFirst = register('egg-tower', 'high');
    const releaseSecond = register('egg-tower', 'high');
    mockEmit.mockReset();

    releaseFirst();

    expect(mockEmit).toHaveBeenCalledTimes(0);

    releaseSecond();

    expect(mockEmit).toHaveBeenCalledTimes(1);
    expect(mockEmit).toHaveBeenLastCalledWith('runtime:resource-inactive', {
      name: 'egg-tower',
      allocationPriority: 'high',
    });
  });

  it('ignores repeated calls to the same release function', () => {
    const release = register('egg-tower');
    release();
    release();

    expect(mockEmit).toHaveBeenCalledTimes(2);
  });

  it('tracks active and high-priority snapshots separately', () => {
    const { result: anyActive } = renderHook(() =>
      useHasActiveRuntimeResource(),
    );
    const { result: highPriority } = renderHook(() =>
      useHasHighPriorityResource(),
    );

    expect(anyActive.current).toBe(false);
    expect(highPriority.current).toBe(false);

    let releaseAudio = () => {};
    act(() => {
      releaseAudio = register('audio');
    });
    expect(anyActive.current).toBe(true);
    expect(highPriority.current).toBe(false);

    let releaseGame = () => {};
    act(() => {
      releaseGame = register('egg-tower', 'high');
    });
    expect(anyActive.current).toBe(true);
    expect(highPriority.current).toBe(true);

    act(() => releaseGame());
    expect(anyActive.current).toBe(true);
    expect(highPriority.current).toBe(false);

    act(() => releaseAudio());
    expect(anyActive.current).toBe(false);
    expect(highPriority.current).toBe(false);
  });

  it('registers and releases the resource around a component lifecycle', () => {
    const { result, unmount } = renderHook(() => {
      useRuntimeResourceRegistration('side-feature', {
        allocationPriority: 'high',
      });
      return useHasHighPriorityResource();
    });

    expect(result.current).toBe(true);
    expect(mockEmit).toHaveBeenCalledWith('runtime:resource-active', {
      name: 'side-feature',
      allocationPriority: 'high',
    });

    unmount();

    expect(mockEmit).toHaveBeenCalledWith('runtime:resource-inactive', {
      name: 'side-feature',
      allocationPriority: 'high',
    });
  });
});
