/**
 * @jest-environment jsdom
 */
import { act, renderHook } from '@testing-library/react';
import type { RefObject } from 'react';
import { renderConfig } from '#/config';
import {
  createInitialState,
  type GameInput,
  type GameState,
  type Vec2,
} from '#/game';
import { getCameraYaw } from '#/render/camera/camera-state';
import { useKeyboardMovement } from './useKeyboardMovement';

/**
 * Projects a world-space `input.move` back onto the screen axes.
 *
 * This is the inverse of the rotation the hook applies, written out separately
 * so the test cannot pass by re-deriving the implementation:
 *
 *   world = R(-yaw) * screen   =>   screen = R(yaw) * world
 *
 * `+x` is right on screen, `+z` is down on screen, so up-screen is `z < 0`.
 */

describe('camera yaw base', () => {
  it('starts at the isometric diagonal', () => {
    expect(renderConfig.camera.baseYaw).toBeCloseTo(-Math.PI / 4, 12);
  });
});
function toScreen(world: Vec2): Vec2 {
  const yaw = getCameraYaw();
  return {
    x: world.x * Math.cos(yaw) - world.z * Math.sin(yaw),
    z: world.x * Math.sin(yaw) + world.z * Math.cos(yaw),
  };
}

function makeStateRef(target: Vec2 | null = null): RefObject<GameState> {
  const state = createInitialState();
  return {
    current: { ...state, worker: { ...state.worker, target } },
  };
}

function press(key: string, target?: EventTarget): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
  });
  act(() => {
    (target ?? window).dispatchEvent(event);
  });
  return event;
}

function release(key: string): void {
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }),
    );
  });
}

/** The hook returns the movement ref itself. */
function move(movementRef: RefObject<GameInput>): Vec2 {
  return movementRef.current?.move ?? { x: 0, z: 0 };
}

describe('useKeyboardMovement', () => {
  it('maps w up-screen and s down-screen', () => {
    const stateRef = makeStateRef();
    const { result } = renderHook(() => useKeyboardMovement(stateRef));

    const event = press('w');
    expect(event.defaultPrevented).toBe(true);
    expect(toScreen(move(result.current)).z).toBeLessThan(-0.9);

    release('w');
    expect(move(result.current)).toEqual({ x: 0, z: 0 });

    press('s');
    expect(toScreen(move(result.current)).z).toBeGreaterThan(0.9);
  });

  it('maps a left-screen and d right-screen', () => {
    const stateRef = makeStateRef();
    const { result } = renderHook(() => useKeyboardMovement(stateRef));

    press('a');
    expect(toScreen(move(result.current)).x).toBeLessThan(-0.9);
    release('a');

    press('d');
    expect(toScreen(move(result.current)).x).toBeGreaterThan(0.9);
  });

  it('is no longer a plain world-axis mapping', () => {
    const stateRef = makeStateRef();
    const { result } = renderHook(() => useKeyboardMovement(stateRef));

    press('w');
    const up = move(result.current);
    // The pre-yaw table had `w: { x: 0, z: -1 }`. Under the 45 deg yaw the
    // world vector has to be diagonal, and still unit length.
    expect(up).not.toEqual({ x: 0, z: -1 });
    expect(up.x).not.toBeCloseTo(0, 6);
    expect(up.z).not.toBeCloseTo(-1, 6);
    expect(Math.hypot(up.x, up.z)).toBeCloseTo(1, 9);
  });

  it('combines w + d into an up-right diagonal', () => {
    const stateRef = makeStateRef();
    const { result } = renderHook(() => useKeyboardMovement(stateRef));

    press('w');
    press('d');
    const diagonal = move(result.current);
    const screen = toScreen(diagonal);
    // Both screen components must be *substantially* off-axis, not a rounding
    // residue: a plain world-axis table would put this sum on the screen axis.
    expect(screen.x).toBeGreaterThan(0.9);
    expect(screen.z).toBeLessThan(-0.9);
    // Two unit contributions add, so the raw sum is longer than a single key.
    expect(Math.hypot(diagonal.x, diagonal.z)).toBeCloseTo(Math.SQRT2, 9);
  });

  it('treats each arrow key exactly like its letter key', () => {
    const stateRef = makeStateRef();
    const { result } = renderHook(() => useKeyboardMovement(stateRef));

    const pairs = [
      ['arrowup', 'w'],
      ['arrowdown', 's'],
      ['arrowleft', 'a'],
      ['arrowright', 'd'],
    ] as const;

    for (const [arrow, letter] of pairs) {
      press(letter);
      const fromLetter = move(result.current);
      release(letter);

      press(arrow);
      expect(move(result.current)).toEqual(fromLetter);
      release(arrow);
    }
  });

  it('points every arrow the right way on screen', () => {
    const stateRef = makeStateRef();
    const { result } = renderHook(() => useKeyboardMovement(stateRef));

    press('arrowup');
    expect(toScreen(move(result.current)).z).toBeLessThan(0);
    release('arrowup');

    press('arrowdown');
    expect(toScreen(move(result.current)).z).toBeGreaterThan(0);
    release('arrowdown');

    press('arrowleft');
    expect(toScreen(move(result.current)).x).toBeLessThan(0);
    release('arrowleft');

    press('arrowright');
    expect(toScreen(move(result.current)).x).toBeGreaterThan(0);
  });

  it('drops a released key and recomputes from the remaining ones', () => {
    const stateRef = makeStateRef();
    const { result } = renderHook(() => useKeyboardMovement(stateRef));

    press('d');
    const rightOnly = move(result.current);
    release('d');

    press('w');
    press('d');
    expect(move(result.current)).not.toEqual(rightOnly);

    release('w');
    // Only `d`'s contribution may survive, at its exact single-key value.
    expect(move(result.current)).toEqual(rightOnly);
  });

  it('reports no movement and ignores keydown while disabled', () => {
    const stateRef = makeStateRef();
    const { result } = renderHook(() =>
      useKeyboardMovement(stateRef, { enabled: false }),
    );

    expect(move(result.current)).toEqual({ x: 0, z: 0 });
    const event = press('w');
    expect(event.defaultPrevented).toBe(false);
    expect(move(result.current)).toEqual({ x: 0, z: 0 });
  });

  it('clears held keys when disabled mid-hold', () => {
    const stateRef = makeStateRef();
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) =>
        useKeyboardMovement(stateRef, { enabled }),
      { initialProps: { enabled: true } },
    );

    press('w');
    expect(move(result.current)).not.toEqual({ x: 0, z: 0 });

    rerender({ enabled: false });
    expect(move(result.current)).toEqual({ x: 0, z: 0 });
  });

  it('ignores keydown that originates in an editable target', () => {
    const stateRef = makeStateRef();
    const input = document.createElement('input');
    document.body.append(input);
    const { result } = renderHook(() => useKeyboardMovement(stateRef));

    const event = press('w', input);
    expect(event.defaultPrevented).toBe(false);
    expect(move(result.current)).toEqual({ x: 0, z: 0 });

    input.remove();
  });

  it('clears the worker target when a movement key is pressed', () => {
    const target = { x: 3, z: -4 };
    const stateRef = makeStateRef(target);
    renderHook(() => useKeyboardMovement(stateRef));
    expect(stateRef.current.worker.target).toEqual(target);

    press('w');
    expect(stateRef.current.worker.target).toBeNull();
  });
});
