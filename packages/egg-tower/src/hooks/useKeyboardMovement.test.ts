/**
 * @jest-environment jsdom
 */
import { act, renderHook } from '@testing-library/react';
import type { RefObject } from 'react';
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

function makeTarget(): {
  target: HTMLElement;
  targetRef: RefObject<HTMLElement>;
} {
  const target = document.createElement('div');
  document.body.append(target);
  return { target, targetRef: { current: target } };
}

function renderMovement(
  stateRef: RefObject<GameState>,
  options: { enabled?: boolean; isBlocked?: () => boolean } = {},
) {
  const { target, targetRef } = makeTarget();
  const rendered = renderHook(() =>
    useKeyboardMovement(stateRef, { ...options, targetRef }),
  );
  return { ...rendered, target, targetRef };
}

function press(key: string, target: EventTarget): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
  });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

function release(key: string, target: EventTarget): void {
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }),
    );
  });
}

/** The hook returns the movement ref itself. */
function move(movementRef: RefObject<GameInput>): Vec2 {
  return movementRef.current?.move ?? { x: 0, z: 0 };
}

describe('useKeyboardMovement', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('maps w up-screen and s down-screen', () => {
    const stateRef = makeStateRef();
    const { result, target } = renderMovement(stateRef);

    const event = press('w', target);
    expect(event.defaultPrevented).toBe(true);
    expect(toScreen(move(result.current)).z).toBeLessThan(-0.9);

    release('w', target);
    expect(move(result.current)).toEqual({ x: 0, z: 0 });

    press('s', target);
    expect(toScreen(move(result.current)).z).toBeGreaterThan(0.9);
  });

  it('maps a left-screen and d right-screen', () => {
    const stateRef = makeStateRef();
    const { result, target } = renderMovement(stateRef);

    press('a', target);
    expect(toScreen(move(result.current)).x).toBeLessThan(-0.9);
    release('a', target);

    press('d', target);
    expect(toScreen(move(result.current)).x).toBeGreaterThan(0.9);
  });

  it('is no longer a plain world-axis mapping', () => {
    const stateRef = makeStateRef();
    const { result, target } = renderMovement(stateRef);

    press('w', target);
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
    const { result, target } = renderMovement(stateRef);

    press('w', target);
    press('d', target);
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
    const { result, target } = renderMovement(stateRef);

    const pairs = [
      ['arrowup', 'w'],
      ['arrowdown', 's'],
      ['arrowleft', 'a'],
      ['arrowright', 'd'],
    ] as const;

    for (const [arrow, letter] of pairs) {
      press(letter, target);
      const fromLetter = move(result.current);
      release(letter, target);

      press(arrow, target);
      expect(move(result.current)).toEqual(fromLetter);
      release(arrow, target);
    }
  });

  it('points every arrow the right way on screen', () => {
    const stateRef = makeStateRef();
    const { result, target } = renderMovement(stateRef);

    press('arrowup', target);
    expect(toScreen(move(result.current)).z).toBeLessThan(0);
    release('arrowup', target);

    press('arrowdown', target);
    expect(toScreen(move(result.current)).z).toBeGreaterThan(0);
    release('arrowdown', target);

    press('arrowleft', target);
    expect(toScreen(move(result.current)).x).toBeLessThan(0);
    release('arrowleft', target);

    press('arrowright', target);
    expect(toScreen(move(result.current)).x).toBeGreaterThan(0);
  });

  it('drops a released key and recomputes from the remaining ones', () => {
    const stateRef = makeStateRef();
    const { result, target } = renderMovement(stateRef);

    press('d', target);
    const rightOnly = move(result.current);
    release('d', target);

    press('w', target);
    press('d', target);
    expect(move(result.current)).not.toEqual(rightOnly);

    release('w', target);
    // Only `d`'s contribution may survive, at its exact single-key value.
    expect(move(result.current)).toEqual(rightOnly);
  });

  it('ignores movement keys dispatched outside the game target', () => {
    const stateRef = makeStateRef();
    const { result } = renderMovement(stateRef);
    const outside = document.createElement('input');
    document.body.append(outside);

    const event = press('w', outside);
    expect(event.defaultPrevented).toBe(false);
    expect(move(result.current)).toEqual({ x: 0, z: 0 });
  });

  it('reports no movement and ignores keydown while disabled', () => {
    const stateRef = makeStateRef();
    const { result, target } = renderMovement(stateRef, { enabled: false });

    expect(move(result.current)).toEqual({ x: 0, z: 0 });
    const event = press('w', target);
    expect(event.defaultPrevented).toBe(false);
    expect(move(result.current)).toEqual({ x: 0, z: 0 });
  });

  it('clears held keys when disabled mid-hold', () => {
    const stateRef = makeStateRef();
    const { target } = makeTarget();
    const targetRef = { current: target };
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) =>
        useKeyboardMovement(stateRef, { enabled, targetRef }),
      { initialProps: { enabled: true } },
    );

    press('w', target);
    expect(move(result.current)).not.toEqual({ x: 0, z: 0 });

    rerender({ enabled: false });
    expect(move(result.current)).toEqual({ x: 0, z: 0 });
  });

  it('ignores keydown that originates in an editable target', () => {
    const stateRef = makeStateRef();
    const input = document.createElement('input');
    document.body.append(input);
    const { result, target } = renderMovement(stateRef);

    const event = new KeyboardEvent('keydown', {
      key: 'w',
      bubbles: true,
      cancelable: true,
    });
    input.dispatchEvent(event);
    // The input is not inside the game keyboard target.
    expect(event.defaultPrevented).toBe(false);
    expect(move(result.current)).toEqual({ x: 0, z: 0 });

    // An editable control inside the game target is still ignored.
    const nested = document.createElement('input');
    target.append(nested);
    press('w', nested);
    expect(move(result.current)).toEqual({ x: 0, z: 0 });
  });

  it('clears held keys when focus leaves the game target', () => {
    const stateRef = makeStateRef();
    const { result, target } = renderMovement(stateRef);
    press('w', target);
    expect(move(result.current)).not.toEqual({ x: 0, z: 0 });

    act(() => {
      target.dispatchEvent(
        new FocusEvent('focusout', {
          bubbles: true,
          relatedTarget: document.body,
        }),
      );
    });
    expect(move(result.current)).toEqual({ x: 0, z: 0 });
  });

  it('ignores movement while blocked and clears held keys once blocked', () => {
    const stateRef = makeStateRef();
    const { target, targetRef } = makeTarget();
    const { result, rerender } = renderHook(
      ({ blocked }: { blocked: boolean }) =>
        useKeyboardMovement(stateRef, {
          isBlocked: () => blocked,
          targetRef,
        }),
      { initialProps: { blocked: false } },
    );

    press('w', target);
    expect(move(result.current)).not.toEqual({ x: 0, z: 0 });

    rerender({ blocked: true });
    expect(move(result.current)).toEqual({ x: 0, z: 0 });

    press('d', target);
    expect(move(result.current)).toEqual({ x: 0, z: 0 });
  });

  it('clears the worker target when a movement key is pressed', () => {
    const target = { x: 3, z: -4 };
    const stateRef = makeStateRef(target);
    const { target: element } = renderMovement(stateRef);
    expect(stateRef.current.worker.target).toEqual(target);

    press('w', element);
    expect(stateRef.current.worker.target).toBeNull();
  });
});
