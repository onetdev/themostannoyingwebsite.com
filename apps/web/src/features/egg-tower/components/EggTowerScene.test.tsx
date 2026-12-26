/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { act, render } from '@testing-library/react';
import { createInitialState, type GameInput, type GameState } from '../game';
import { EggTowerScene } from './EggTowerScene';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

const mockEmit = jest.fn();
jest.mock('@/platform/events/event-bus', () => ({
  emit: (...args: unknown[]) => mockEmit(...args),
}));

const mockTick = jest.fn();
const mockResize = jest.fn();
const mockDestroy = jest.fn();
let shouldFail = false;

jest.mock('../render/scene', () => ({
  createFarmScene: jest.fn(() => {
    if (shouldFail) {
      throw new Error('no webgl');
    }
    return {
      tick: mockTick,
      resize: mockResize,
      destroy: mockDestroy,
    };
  }),
}));

describe('EggTowerScene', () => {
  const originalRaf = window.requestAnimationFrame;
  const originalCancel = window.cancelAnimationFrame;
  const originalResizeObserver = window.ResizeObserver;

  beforeEach(() => {
    shouldFail = false;
    mockEmit.mockReset();
    mockTick.mockReset();
    mockResize.mockReset();
    mockDestroy.mockReset();
    window.requestAnimationFrame = jest.fn(() => 1);
    window.cancelAnimationFrame = jest.fn();
    window.ResizeObserver = class {
      observe() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });

  afterEach(() => {
    window.requestAnimationFrame = originalRaf;
    window.cancelAnimationFrame = originalCancel;
    window.ResizeObserver = originalResizeObserver;
  });

  function renderScene(overrides?: {
    onPick?: jest.Mock;
    onFallback?: jest.Mock;
  }) {
    const stateRef: React.RefObject<GameState> = {
      current: createInitialState(),
    };
    const movementRef: React.RefObject<GameInput> = {
      current: { move: { x: 0, z: 0 } },
    };
    render(
      <EggTowerScene
        stateRef={stateRef}
        movementRef={movementRef}
        onPick={overrides?.onPick ?? jest.fn()}
        onFallback={overrides?.onFallback ?? jest.fn()}
        resolveStationTitle={() => ({ title: 'x' })}
      />,
    );
    return { stateRef, movementRef };
  }

  it('creates the scene and persists the state returned by the tick', () => {
    const { stateRef } = renderScene();
    const pump = (window.requestAnimationFrame as jest.Mock).mock.calls[0]?.[0];
    expect(typeof pump).toBe('function');

    const nextState = {
      ...stateRef.current,
      worker: { ...stateRef.current.worker, x: 4, z: 2 },
    };
    mockTick.mockReturnValue(nextState);

    act(() => pump(1000));

    expect(mockTick).toHaveBeenCalled();
    expect(stateRef.current.worker.x).toBe(4);
    expect(stateRef.current.worker.z).toBe(2);
  });

  it('reports a fallback when WebGL cannot be initialized', () => {
    shouldFail = true;
    const onFallback = jest.fn();
    renderScene({ onFallback });

    expect(onFallback).toHaveBeenCalledTimes(1);
  });

  it('forwarded pointer picks to the onPick handler', () => {
    const onPick = jest.fn();
    renderScene({ onPick });
    const pump = (window.requestAnimationFrame as jest.Mock).mock.calls[0]?.[0];
    mockTick.mockImplementation(
      ({ onPick: pick }: { onPick: (p: { x: number; z: number }) => void }) => {
        pick({ x: 1, z: 2 });
      },
    );

    act(() => pump(1000));

    expect(onPick).toHaveBeenCalledWith({ x: 1, z: 2 });
  });

  it('passes the saved island seed to the scene factory', () => {
    const createFarmScene = jest.mocked(
      require('../render/scene').createFarmScene,
    );
    createFarmScene.mockClear();
    const stateRef: React.RefObject<GameState> = {
      current: createInitialState(0xabcdef),
    };
    render(
      <EggTowerScene
        stateRef={stateRef}
        movementRef={{ current: { move: { x: 0, z: 0 } } }}
        onPick={jest.fn()}
        onFallback={jest.fn()}
        resolveStationTitle={() => ({ title: 'x' })}
      />,
    );
    expect(createFarmScene).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ islandSeed: 0xabcdef }),
    );
  });

  it('disposes the scene and listeners on unmount', () => {
    const { unmount } = render(
      <EggTowerScene
        stateRef={{ current: createInitialState() }}
        movementRef={{ current: { move: { x: 0, z: 0 } } }}
        onPick={jest.fn()}
        onFallback={jest.fn()}
        resolveStationTitle={() => ({ title: 'x' })}
      />,
    );

    unmount();

    expect(mockDestroy).toHaveBeenCalledTimes(1);
    expect(window.cancelAnimationFrame).toHaveBeenCalled();
  });

  it('registers the scene as a high-priority runtime resource while mounted', () => {
    const { unmount } = render(
      <EggTowerScene
        stateRef={{ current: createInitialState() }}
        movementRef={{ current: { move: { x: 0, z: 0 } } }}
        onPick={jest.fn()}
        onFallback={jest.fn()}
        resolveStationTitle={() => ({ title: 'x' })}
      />,
    );

    expect(mockEmit).toHaveBeenCalledWith('runtime:resource-active', {
      name: 'egg-tower',
      allocationPriority: 'high',
    });

    unmount();

    expect(mockEmit).toHaveBeenCalledWith('runtime:resource-inactive', {
      name: 'egg-tower',
      allocationPriority: 'high',
    });
  });
});
