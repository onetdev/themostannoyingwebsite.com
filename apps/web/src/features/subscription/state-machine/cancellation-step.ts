/**
 * Explicit step machine for the subscription cancellation funnel.
 *
 * Steps run in a fixed linear order; `nextStep` clamps at the last step and
 * `goToStep` is used by flows that complete asynchronously (e.g. confirmation).
 */
export type CancellationStep =
  'reasons' | 'feedback' | 'valdo' | 'upsell' | 'email' | 'confirmation';

export const CANCELLATION_STEP_ORDER: readonly CancellationStep[] = [
  'reasons',
  'feedback',
  'valdo',
  'upsell',
  'email',
  'confirmation',
];

export type CancellationEvent =
  { type: 'NEXT' } | { type: 'GO_TO'; step: CancellationStep };

export function transitionCancellationStep(
  step: CancellationStep,
  event: CancellationEvent,
): CancellationStep {
  switch (event.type) {
    case 'GO_TO':
      return event.step;
    case 'NEXT': {
      const index = CANCELLATION_STEP_ORDER.indexOf(step);
      return (
        CANCELLATION_STEP_ORDER[index + 1] ??
        CANCELLATION_STEP_ORDER[CANCELLATION_STEP_ORDER.length - 1]
      );
    }
  }
}
