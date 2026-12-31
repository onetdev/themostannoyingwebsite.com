/**
 * Explicit phase transitions for the off-schedule pickup truck.
 *
 * `away` -> `arriving` (approach + overshoot + reverse-in) -> `parked` ->
 * `loading` -> `leaving` (exit + left turn onto road) -> `away`.
 * Any other event is a no-op, so out-of-order ticks cannot skip phases.
 */
import type { PickupTruckPhase } from '#/game/types';

export type PickupTruckEvent =
  | 'ARRIVAL_TIMER_ELAPSED'
  | 'ARRIVED'
  | 'PARK_TIMER_ELAPSED'
  | 'DEPART'
  | 'LEFT_FIELD';

export function transitionPickupTruckPhase(
  phase: PickupTruckPhase,
  event: PickupTruckEvent,
): PickupTruckPhase {
  switch (event) {
    case 'ARRIVAL_TIMER_ELAPSED':
      return phase === 'away' ? 'arriving' : phase;
    case 'ARRIVED':
      return phase === 'arriving' ? 'parked' : phase;
    case 'PARK_TIMER_ELAPSED':
      return phase === 'parked' ? 'loading' : phase;
    case 'DEPART':
      return phase === 'loading' ? 'leaving' : phase;
    case 'LEFT_FIELD':
      return phase === 'leaving' ? 'away' : phase;
  }
}
