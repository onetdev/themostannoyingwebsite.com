/**
 * Explicit phase transitions for a weasel raid.
 *
 * `digging` -> `grabbing` -> `retreating`. A raid can also abort into
 * `retreating` from either active phase (coop protected or dawn).
 */
import type { WeaselPhase } from '#/game/types';

export type WeaselEvent = 'DIG_COMPLETE' | 'GRAB_COMPLETE' | 'ABORT';

export function transitionWeaselPhase(
  phase: WeaselPhase,
  event: WeaselEvent,
): WeaselPhase {
  switch (event) {
    case 'DIG_COMPLETE':
      return phase === 'digging' ? 'grabbing' : phase;
    case 'GRAB_COMPLETE':
      return phase === 'grabbing' ? 'retreating' : phase;
    case 'ABORT':
      return phase === 'digging' || phase === 'grabbing' ? 'retreating' : phase;
  }
}
