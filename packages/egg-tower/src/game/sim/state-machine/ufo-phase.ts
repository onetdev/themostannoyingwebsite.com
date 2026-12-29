/**
 * Explicit phase transitions for a UFO visit.
 *
 * `arriving` -> `beaming` -> `leaving`. A saucer still flying in aborts into
 * `leaving` at dawn; a beam already lifting a cow finishes first.
 */
import type { UfoPhase } from '#/game/types';

export type UfoEvent = 'ARRIVED' | 'BEAM_COMPLETE' | 'ABORT';

export function transitionUfoPhase(phase: UfoPhase, event: UfoEvent): UfoPhase {
  switch (event) {
    case 'ARRIVED':
      return phase === 'arriving' ? 'beaming' : phase;
    case 'BEAM_COMPLETE':
      return phase === 'beaming' ? 'leaving' : phase;
    case 'ABORT':
      return phase === 'arriving' ? 'leaving' : phase;
  }
}
