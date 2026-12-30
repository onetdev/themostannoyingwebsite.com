'use client';

import { type RefObject, useEffect, useRef } from 'react';
import {
  applyCheatCode,
  CHEAT_CODES,
  type CheatCode,
  type GameState,
} from '#/game';
import { isEditableTarget } from '#/utils/editable-target';

interface CheatCodeOptions {
  stateRef: RefObject<GameState>;
  onCheat: (code: CheatCode) => void;
  /** Keyboard owner element; cheat keys only apply while focus is inside it. */
  targetRef: RefObject<HTMLElement | null>;
  /** Additional dynamic blocker (e.g. an open drawer or modal). */
  isBlocked?: () => boolean;
  /** When false, typed cheat codes are ignored (e.g. while a dialog is open). */
  enabled?: boolean;
}

const LONGEST_CODE_LENGTH = Math.max(...CHEAT_CODES.map((code) => code.length));

/**
 * Tracks typed text while the game has focus. Typing any cheat code
 * (`motherload`, `hesoyam`, `iddqd`) applies it and invokes `onCheat` so the
 * shell can announce / persist it.
 */
export function useCheatCode({
  stateRef,
  onCheat,
  targetRef,
  isBlocked,
  enabled = true,
}: CheatCodeOptions): void {
  const bufferRef = useRef('');
  const onCheatRef = useRef(onCheat);
  onCheatRef.current = onCheat;
  const isBlockedRef = useRef(isBlocked);
  isBlockedRef.current = isBlocked;

  useEffect(() => {
    const target = targetRef.current;
    if (!target) {
      return;
    }
    if (!enabled) {
      bufferRef.current = '';
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        isBlockedRef.current?.() ||
        isEditableTarget(event.target) ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }
      if (event.key.length !== 1) {
        return;
      }
      const next = `${bufferRef.current}${event.key.toLowerCase()}`;
      bufferRef.current = next.slice(-LONGEST_CODE_LENGTH);
      const matched = CHEAT_CODES.find((code) =>
        bufferRef.current.endsWith(code),
      );
      if (matched) {
        bufferRef.current = '';
        const current = stateRef.current;
        if (current) {
          stateRef.current = applyCheatCode(current, matched);
          onCheatRef.current(matched);
        }
      }
    };

    const clearBuffer = () => {
      bufferRef.current = '';
    };

    target.addEventListener('keydown', onKeyDown);
    target.addEventListener('focusout', clearBuffer);
    window.addEventListener('blur', clearBuffer);
    return () => {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('focusout', clearBuffer);
      window.removeEventListener('blur', clearBuffer);
    };
  }, [stateRef, targetRef, enabled]);
}
