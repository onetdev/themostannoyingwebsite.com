'use client';

import { type RefObject, useEffect, useRef } from 'react';
import type { GameInput, GameState } from '../game';

const KEY_TO_DIRECTION: Record<string, { x: number; z: number }> = {
  w: { x: 0, z: -1 },
  arrowup: { x: 0, z: -1 },
  s: { x: 0, z: 1 },
  arrowdown: { x: 0, z: 1 },
  a: { x: -1, z: 0 },
  arrowleft: { x: -1, z: 0 },
  d: { x: 1, z: 0 },
  arrowright: { x: 1, z: 0 },
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  );
}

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
