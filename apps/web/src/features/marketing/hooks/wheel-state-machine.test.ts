import {
  type AnimatedWheelState,
  transitionWheelState,
  type WheelEvent,
  type WheelMachineContext,
} from './wheel-state-machine';

const available: WheelMachineContext = { hasPrizes: true, hasItems: true };
const unavailable: WheelMachineContext = { hasPrizes: false, hasItems: true };

describe('wheel state machine', () => {
  it('starts spinning only when ready with prizes and items', () => {
    expect(transitionWheelState('ready', 'SPIN', available)).toBe('spinning');
    expect(transitionWheelState('ready', 'SPIN', unavailable)).toBe('ready');
    expect(
      transitionWheelState('ready', 'SPIN', {
        hasPrizes: true,
        hasItems: false,
      }),
    ).toBe('ready');
    expect(transitionWheelState('spinning', 'SPIN', available)).toBe(
      'spinning',
    );
    expect(transitionWheelState('completed', 'SPIN', available)).toBe(
      'completed',
    );
  });

  it('completes only an in-flight spin', () => {
    expect(
      transitionWheelState('spinning', 'ANIMATION_COMPLETE', available),
    ).toBe('completed');
    expect(transitionWheelState('ready', 'ANIMATION_COMPLETE', available)).toBe(
      'ready',
    );
    expect(
      transitionWheelState('completed', 'ANIMATION_COMPLETE', available),
    ).toBe('completed');
  });

  it('accepts every event from every state', () => {
    const states: AnimatedWheelState[] = ['ready', 'spinning', 'completed'];
    const events: WheelEvent[] = ['SPIN', 'ANIMATION_COMPLETE'];

    for (const state of states) {
      for (const event of events) {
        expect(() =>
          transitionWheelState(state, event, available),
        ).not.toThrow();
      }
    }
  });
});
