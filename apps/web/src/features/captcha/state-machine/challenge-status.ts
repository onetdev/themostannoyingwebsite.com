/**
 * Explicit phase machine for the captcha field trigger.
 *
 * `idle | failed | resolved` -> `loading` -> `challenge` -> `resolved | failed`.
 * Triggering while a challenge is loading or open is a no-op.
 */
export type ChallengeStatus =
  'idle' | 'loading' | 'challenge' | 'failed' | 'resolved';

export type ChallengeEvent = 'TRIGGER' | 'OPEN' | 'RESOLVED' | 'FAILED';

export function transitionChallengeStatus(
  status: ChallengeStatus,
  event: ChallengeEvent,
): ChallengeStatus {
  switch (event) {
    case 'TRIGGER':
      return status === 'loading' || status === 'challenge'
        ? status
        : 'loading';
    case 'OPEN':
      return status === 'loading' ? 'challenge' : status;
    case 'RESOLVED':
      return status === 'challenge' ? 'resolved' : status;
    case 'FAILED':
      return status === 'challenge' ? 'failed' : status;
  }
}
