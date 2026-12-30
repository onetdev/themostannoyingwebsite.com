/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { act, render } from '@testing-library/react';
import { createInitialState, type GameInput, type GameState } from '#/game';
import { EggTowerScene } from './EggTowerScene';

jest.mock('use-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

const mockTick = jest.fn();
const mockResize = jest.fn();
const mockDestroy = jest.fn();
const mockIsContextLost = jest.fn(() => false);
let shouldFail = false;

jest.mock('#/render/scene', () => ({
  createFarmScene: jest.fn(() => {
    if (shouldFail) {
      throw new Error('no webgl');
    }
    return {
      tick: mockTick,
      resize: mockResize,
      isContextLost: mockIsContextLost,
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
    mockTick.mockReset();
    mockResize.mockReset();
    mockDestroy.mockReset();
    mockIsContextLost.mockReset().mockReturnValue(false);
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
    isDevelopment?: boolean;
  }) {
    const stateRef: React.RefObject<GameState> = {
      current: createInitialState(),
    };
    const movementRef: React.RefObject<GameInput> = {
      current: { move: { x: 0, z: 0 } },
    };
    const result = render(
      <EggTowerScene
        stateRef={stateRef}
        movementRef={movementRef}
        onPick={overrides?.onPick ?? jest.fn()}
        onFallback={overrides?.onFallback ?? jest.fn()}
        resolveStationTitle={() => ({ title: 'x' })}
        isDevelopment={overrides?.isDevelopment ?? true}
      />,
    );
    return { stateRef, movementRef, ...result };
  }

  function latestPump(): (time: number) => void {
    const calls = (window.requestAnimationFrame as jest.Mock).mock.calls;
    return calls[calls.length - 1]?.[0] as (time: number) => void;
  }

  it('creates the scene and persists the state returned by the tick', () => {
    const { stateRef } = renderScene();
    const pump = latestPump();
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
    const pump = latestPump();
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
      require('#/render/scene').createFarmScene,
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
    const { unmount } = renderScene();

    unmount();

    expect(mockDestroy).toHaveBeenCalledTimes(1);
    expect(window.cancelAnimationFrame).toHaveBeenCalled();
  });

  it('mounts a fresh canvas for each scene instance', () => {
    const createFarmScene = jest.mocked(
      require('#/render/scene').createFarmScene,
    );
    createFarmScene.mockClear();
    const { container, unmount } = renderScene();
    const firstCanvas = container.querySelector('canvas');
    expect(firstCanvas).not.toBeNull();
    unmount();

    renderScene();
    const secondCanvas = document.querySelector('canvas');
    expect(secondCanvas).not.toBeNull();
    expect(secondCanvas).not.toBe(firstCanvas);
  });

  it('creates a focusable canvas with an accessible role and focus ring', () => {
    const { container } = renderScene();
    const canvas = container.querySelector('canvas');
    expect(canvas).not.toBeNull();
    expect(canvas?.tabIndex).toBe(0);
    expect(canvas?.getAttribute('role')).toBe('application');
    expect(canvas?.getAttribute('aria-label')).toBe('game.canvasLabel');
    expect(canvas?.className).toContain('focus-visible:outline-2');
  });

  it('auto-focuses the canvas on first mount when nothing else has focus', () => {
    document.body.focus();
    const { container } = renderScene();
    expect(document.activeElement).toBe(container.querySelector('canvas'));
  });

  it('does not steal focus from an input the user already reached', () => {
    const input = document.createElement('input');
    document.body.append(input);
    input.focus();

    renderScene();

    expect(document.activeElement).toBe(input);
    input.remove();
  });

  it('focuses the canvas on pointer down', () => {
    const { container } = renderScene();
    const canvas = container.querySelector('canvas') as HTMLCanvasElement;
    canvas.blur();
    expect(document.activeElement).not.toBe(canvas);

    act(() => {
      canvas.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    });

    expect(document.activeElement).toBe(canvas);
  });

  it('keeps focus on the replacement canvas after development recovery', () => {
    const { container } = renderScene();
    const firstCanvas = container.querySelector('canvas') as HTMLCanvasElement;
    firstCanvas.focus();

    act(() => {
      firstCanvas.dispatchEvent(new Event('webglcontextlost'));
    });

    const secondCanvas = container.querySelector('canvas');
    expect(secondCanvas).not.toBe(firstCanvas);
    expect(document.activeElement).toBe(secondCanvas);
  });

  it('does not move focus to the replacement canvas when it was not focused', () => {
    const input = document.createElement('input');
    document.body.append(input);
    input.focus();

    const { container } = renderScene();
    const firstCanvas = container.querySelector('canvas') as HTMLCanvasElement;
    act(() => {
      firstCanvas.dispatchEvent(new Event('webglcontextlost'));
    });

    expect(document.activeElement).toBe(input);
    input.remove();
  });

  describe('development recovery', () => {
    it('rebuilds the scene on a new canvas when the WebGL context is lost', () => {
      const createFarmScene = jest.mocked(
        require('#/render/scene').createFarmScene,
      );
      createFarmScene.mockClear();
      const onFallback = jest.fn();
      const { stateRef, container } = renderScene({ onFallback });
      const firstCanvas = container.querySelector('canvas');
      const stateBefore = stateRef.current;

      act(() => {
        firstCanvas?.dispatchEvent(new Event('webglcontextlost'));
      });

      expect(mockDestroy).toHaveBeenCalledTimes(1);
      expect(createFarmScene).toHaveBeenCalledTimes(2);
      const secondCanvas = container.querySelector('canvas');
      expect(secondCanvas).not.toBeNull();
      expect(secondCanvas).not.toBe(firstCanvas);
      // Farm progress survives the rebuild.
      expect(stateRef.current).toBe(stateBefore);
      expect(onFallback).not.toHaveBeenCalled();
    });

    it('rebuilds when a tick throws or the context reports lost', () => {
      const createFarmScene = jest.mocked(
        require('#/render/scene').createFarmScene,
      );
      createFarmScene.mockClear();
      const consoleError = jest
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      const { stateRef } = renderScene();
      const stateBefore = stateRef.current;

      mockTick.mockImplementationOnce(() => {
        throw new Error('boom');
      });
      act(() => latestPump()(1000));
      expect(createFarmScene).toHaveBeenCalledTimes(2);
      expect(consoleError).toHaveBeenCalled();
      expect(stateRef.current).toBe(stateBefore);

      mockIsContextLost.mockReturnValueOnce(true);
      act(() => latestPump()(2000));
      expect(createFarmScene).toHaveBeenCalledTimes(3);
      consoleError.mockRestore();
    });

    it('falls back after repeated failures instead of looping forever', () => {
      const consoleError = jest
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      const onFallback = jest.fn();
      const { container } = renderScene({ onFallback });

      for (let attempt = 0; attempt < 4; attempt += 1) {
        const canvas = container.querySelector('canvas');
        act(() => {
          canvas?.dispatchEvent(new Event('webglcontextlost'));
        });
      }

      expect(onFallback).toHaveBeenCalledTimes(1);
      consoleError.mockRestore();
    });

    it('does not auto-recover when the host does not pass isDevelopment', () => {
      const createFarmScene = jest.mocked(
        require('#/render/scene').createFarmScene,
      );
      createFarmScene.mockClear();
      const { container } = renderScene({ isDevelopment: false });
      const canvas = container.querySelector('canvas');

      act(() => {
        canvas?.dispatchEvent(new Event('webglcontextlost'));
      });

      expect(createFarmScene).toHaveBeenCalledTimes(1);
      expect(mockDestroy).not.toHaveBeenCalled();
    });
  });
});
