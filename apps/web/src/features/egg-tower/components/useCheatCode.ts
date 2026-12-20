'use client';

import { type RefObject, useEffect, useRef } from 'react';
import {
  applyCheatCode,
  CHEAT_CODES,
  type CheatCode,
  type GameState,
} from '../game';

interface CheatCodeOptions {
  stateRef: RefObject<GameState>;
  onCheat: (code: CheatCode) => void;
  /** When false, typed cheat codes are ignored (e.g. while a dialog is open). */
  enabled?: boolean;
}

const LONGEST_CODE_LENGTH = Math.max(...CHEAT_CODES.map((code) => code.length));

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

/**
 * Tracks typed text while the game has focus. Typing any cheat code
 * (`motherload`, `hesoyam`, `iddqd`) applies it and invokes `onCheat` so the
 * shell can announce / persist it.
 */
export function useCheatCode({
  stateRef,
  onCheat,
  enabled = true,
}: CheatCodeOptions): void {
  const bufferRef = useRef('');
  const onCheatRef = useRef(onCheat);
  onCheatRef.current = onCheat;

  useEffect(() => {
    if (!enabled) {
      bufferRef.current = '';
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (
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

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stateRef, enabled]);
}
