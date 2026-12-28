/**
 * Explicit phase machine for the fake passkey prompt.
 *
 * `prompt | error` -> `verifying` -> `error | prompt`;
 * closing the dialog always resets back to `prompt`.
 */
export type PasskeyStatus = 'prompt' | 'verifying' | 'error';

export type PasskeyEvent = 'SUBMIT' | 'VERIFY_FAILED' | 'CLOSE';

export function transitionPasskeyStatus(
  status: PasskeyStatus,
  event: PasskeyEvent,
): PasskeyStatus {
  switch (event) {
    case 'SUBMIT':
      return status === 'prompt' || status === 'error' ? 'verifying' : status;
    case 'VERIFY_FAILED':
      return status === 'verifying' ? 'error' : status;
    case 'CLOSE':
      return 'prompt';
  }
}
