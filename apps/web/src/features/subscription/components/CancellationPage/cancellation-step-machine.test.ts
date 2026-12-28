import {
  CANCELLATION_STEP_ORDER,
  type CancellationEvent,
  type CancellationStep,
  transitionCancellationStep,
} from './cancellation-step-machine';

describe('cancellation step machine', () => {
  it('advances through the fixed step order', () => {
    let step: CancellationStep = CANCELLATION_STEP_ORDER[0];
    for (const expected of CANCELLATION_STEP_ORDER.slice(1)) {
      step = transitionCancellationStep(step, { type: 'NEXT' });
      expect(step).toBe(expected);
    }
  });

  it('clamps at the last step', () => {
    expect(transitionCancellationStep('confirmation', { type: 'NEXT' })).toBe(
      'confirmation',
    );
  });

  it('jumps directly to a target step', () => {
    expect(
      transitionCancellationStep('reasons', {
        type: 'GO_TO',
        step: 'confirmation',
      }),
    ).toBe('confirmation');
  });

  it('accepts every event from every step', () => {
    const events: CancellationEvent[] = [
      { type: 'NEXT' },
      ...CANCELLATION_STEP_ORDER.map(
        (step): CancellationEvent => ({ type: 'GO_TO', step }),
      ),
    ];

    for (const step of CANCELLATION_STEP_ORDER) {
      for (const event of events) {
        expect(() => transitionCancellationStep(step, event)).not.toThrow();
      }
    }
  });
});
