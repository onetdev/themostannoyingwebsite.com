/**
 * Explicit phase transitions for a market customer.
 *
 * `walking` -> `waiting` -> `leaving`; a waiting customer whose queue slot
 * shifts or whose patience runs out moves forward to `leaving` directly, and
 * a received sale also leaves from `waiting`.
 */
import type { CustomerPhase } from '#/game/types';

export type CustomerEvent =
  'WALK_TO_SLOT' | 'REACHED_SLOT' | 'SERVED' | 'GAVE_UP';

export function transitionCustomerPhase(
  phase: CustomerPhase,
  event: CustomerEvent,
): CustomerPhase {
  switch (event) {
    case 'WALK_TO_SLOT':
      return phase === 'waiting' ? 'walking' : phase;
    case 'REACHED_SLOT':
      return phase === 'walking' ? 'waiting' : phase;
    case 'SERVED':
    case 'GAVE_UP':
      return phase === 'waiting' ? 'leaving' : phase;
  }
}
