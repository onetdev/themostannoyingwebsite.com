/**
 * Explicit phase machine for the animated prize wheel.
 *
 * `ready` -> `spinning` -> `completed`. Spinning requires available prizes
 * and a ready wheel; completion requires an in-flight spin.
 */
export type AnimatedWheelState = 'ready' | 'spinning' | 'completed';

export type WheelEvent = 'SPIN' | 'ANIMATION_COMPLETE';

export interface WheelMachineContext {
  hasPrizes: boolean;
  hasItems: boolean;
}

export function transitionWheelState(
  state: AnimatedWheelState,
  event: WheelEvent,
  context: WheelMachineContext,
): AnimatedWheelState {
  switch (event) {
    case 'SPIN':
      return state === 'ready' && context.hasPrizes && context.hasItems
        ? 'spinning'
        : state;
    case 'ANIMATION_COMPLETE':
      return state === 'spinning' ? 'completed' : state;
  }
}
