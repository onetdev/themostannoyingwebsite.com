'use client';

import { type RefObject, useCallback, useEffect, useRef } from 'react';
import type { GameInput, GameState, Vec2 } from '#/game';
import { getCameraYaw } from '#/render/camera/camera-state';
import { isEditableTarget } from '#/utils/editable-target';

/**
 * Raw movement intents in **screen space**: `+x` is right on screen and `+z` is
 * down on screen, independent of where the camera points.
 */
const SCREEN_UP: Vec2 = { x: 0, z: -1 };
const SCREEN_DOWN: Vec2 = { x: 0, z: 1 };
const SCREEN_LEFT: Vec2 = { x: -1, z: 0 };
const SCREEN_RIGHT: Vec2 = { x: 1, z: 0 };

/**
 * Rotates a screen-space vector into the world plane using the *current*
 * camera yaw. The simulation consumes `input.move` as a world-space vector, so
 * keys are rotated every time they are read rather than baked at module load —
 * a 90° camera snap changes what "up" means immediately.
 */
function screenToWorld(screen: Vec2): Vec2 {
  const yaw = getCameraYaw();
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return {
    x: screen.x * cos + screen.z * sin,
    z: screen.z * cos - screen.x * sin,
  };
}

const SCREEN_DIRECTIONS: Record<string, Vec2> = {
  w: SCREEN_UP,
  arrowup: SCREEN_UP,
  s: SCREEN_DOWN,
  arrowdown: SCREEN_DOWN,
  a: SCREEN_LEFT,
  arrowleft: SCREEN_LEFT,
  d: SCREEN_RIGHT,
  arrowright: SCREEN_RIGHT,
};

export interface KeyboardMovementOptions {
  /** When false, held keys are cleared and new movement input is ignored. */
  enabled?: boolean;
  /** Additional dynamic blocker (e.g. an open drawer or modal). */
  isBlocked?: () => boolean;
  /** Keyboard owner element; movement keys only apply while focus is inside it. */
  targetRef: RefObject<HTMLElement | null>;
}

export function useKeyboardMovement(
  stateRef: RefObject<GameState>,
  options: KeyboardMovementOptions,
): RefObject<GameInput> {
  const enabled = options.enabled ?? true;
  const movementRef = useRef<GameInput>({ move: { x: 0, z: 0 } });
  const keysRef = useRef(new Set<string>());

  const updateMovement = useCallback(() => {
    let screenX = 0;
    let screenZ = 0;
    for (const key of keysRef.current) {
      const direction = SCREEN_DIRECTIONS[key];
      if (direction) {
        screenX += direction.x;
        screenZ += direction.z;
      }
    }
    const move = screenToWorld({ x: screenX, z: screenZ });
    movementRef.current = { move };
  }, []);

  const clearKeys = useCallback(() => {
    keysRef.current.clear();
    updateMovement();
  }, [updateMovement]);

  const isBlocked = options.isBlocked;
  const isBlockedRef = useRef(isBlocked);
  isBlockedRef.current = isBlocked;

  useEffect(() => {
    if (isBlocked?.()) {
      clearKeys();
      return;
    }
    const target = options.targetRef.current;
    if (!target) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !enabled ||
        isBlockedRef.current?.() ||
        isEditableTarget(event.target) ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      if (!SCREEN_DIRECTIONS[key]) {
        return;
      }
      event.preventDefault();
      keysRef.current.add(key);
      if (stateRef.current?.worker.target) {
        stateRef.current = {
          ...stateRef.current,
          worker: { ...stateRef.current.worker, target: null },
        };
      }
      updateMovement();
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (keysRef.current.delete(event.key.toLowerCase())) {
        updateMovement();
      }
    };

    const onFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget;
      if (next instanceof Node && target.contains(next)) {
        return;
      }
      clearKeys();
    };

    if (!enabled) {
      clearKeys();
      return;
    }
    target.addEventListener('keydown', onKeyDown);
    target.addEventListener('keyup', onKeyUp);
    target.addEventListener('focusout', onFocusOut);
    window.addEventListener('blur', clearKeys);
    return () => {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('focusout', onFocusOut);
      window.removeEventListener('blur', clearKeys);
    };
  }, [
    stateRef,
    enabled,
    options.targetRef,
    isBlocked,
    updateMovement,
    clearKeys,
  ]);

  return movementRef;
}
