'use client';

import { type RefObject, useEffect, useRef } from 'react';
import type { GameInput, GameState, Vec2 } from '../game';
import { ISO_YAW } from '../render/core/camera';
import { isEditableTarget } from '../utils/editable-target';

/**
 * Raw movement intents in **screen space**: `+x` is right on screen and `+z` is
 * down on screen, independent of where the camera points.
 */
const SCREEN_UP: Vec2 = { x: 0, z: -1 };
const SCREEN_DOWN: Vec2 = { x: 0, z: 1 };
const SCREEN_LEFT: Vec2 = { x: -1, z: 0 };
const SCREEN_RIGHT: Vec2 = { x: 1, z: 0 };

/**
 * Rotates a screen-space vector into the world plane.
 *
 * The rig is yawed by `ISO_YAW` about Y, so world-to-screen is a rotation by
 * `+ISO_YAW` and screen-to-world is its inverse, a rotation by `-ISO_YAW`:
 *
 *   world.x = screen.x * cos(yaw) + screen.z * sin(yaw)
 *   world.z = screen.z * cos(yaw) - screen.x * sin(yaw)
 *
 * At `ISO_YAW = -PI/4` (camera south-west, looking north-east) that yields
 * `up -> (+0.707, -0.707)`, i.e. north-east on the map reads as up-screen.
 *
 * The simulation consumes `input.move` as a **world-space** vector
 * (`stepKeyboardMove` builds `facing` from it and scales by the world step), so
 * every key has to arrive here already rotated. With a north-up camera at yaw 0
 * this rotation is the identity and the mapping degrades to the plain world axes.
 */
function screenToWorld(screen: Vec2): Vec2 {
  const cos = Math.cos(ISO_YAW);
  const sin = Math.sin(ISO_YAW);
  return {
    x: screen.x * cos + screen.z * sin,
    z: screen.z * cos - screen.x * sin,
  };
}

const WORLD_UP = screenToWorld(SCREEN_UP);
const WORLD_DOWN = screenToWorld(SCREEN_DOWN);
const WORLD_LEFT = screenToWorld(SCREEN_LEFT);
const WORLD_RIGHT = screenToWorld(SCREEN_RIGHT);

/**
 * World-space direction for each movement key. Values are not rounded: the
 * components are `+-cos`/`+-sin` of the yaw, which are exact enough, and the
 * simulation normalises `input.move` before stepping.
 */
const KEY_TO_DIRECTION: Record<string, { x: number; z: number }> = {
  w: WORLD_UP,
  arrowup: WORLD_UP,
  s: WORLD_DOWN,
  arrowdown: WORLD_DOWN,
  a: WORLD_LEFT,
  arrowleft: WORLD_LEFT,
  d: WORLD_RIGHT,
  arrowright: WORLD_RIGHT,
};

export interface KeyboardMovementOptions {
  /** When false, held keys are cleared and new movement input is ignored. */
  enabled?: boolean;
}

export function useKeyboardMovement(
  stateRef: RefObject<GameState>,
  options: KeyboardMovementOptions = {},
): RefObject<GameInput> {
  const enabled = options.enabled ?? true;
  const movementRef = useRef<GameInput>({ move: { x: 0, z: 0 } });
  const keysRef = useRef(new Set<string>());

  useEffect(() => {
    const updateMovement = () => {
      let x = 0;
      let z = 0;
      for (const key of keysRef.current) {
        const direction = KEY_TO_DIRECTION[key];
        if (direction) {
          x += direction.x;
          z += direction.z;
        }
      }
      movementRef.current = { move: { x, z } };
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !enabled ||
        isEditableTarget(event.target) ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      if (!KEY_TO_DIRECTION[key]) {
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

    const onBlur = () => {
      keysRef.current.clear();
      updateMovement();
    };

    if (!enabled) {
      keysRef.current.clear();
      updateMovement();
      return;
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [stateRef, enabled]);

  return movementRef;
}
