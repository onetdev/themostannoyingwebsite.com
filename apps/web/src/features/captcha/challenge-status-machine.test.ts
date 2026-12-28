import {
  type ChallengeEvent,
  type ChallengeStatus,
  transitionChallengeStatus,
} from './challenge-status-machine';

describe('challenge status machine', () => {
  it.each<ChallengeStatus>(['idle', 'failed', 'resolved'])(
    'starts loading from %s',
    (status) => {
      expect(transitionChallengeStatus(status, 'TRIGGER')).toBe('loading');
    },
  );

  it('ignores trigger while loading or challenging', () => {
    expect(transitionChallengeStatus('loading', 'TRIGGER')).toBe('loading');
    expect(transitionChallengeStatus('challenge', 'TRIGGER')).toBe('challenge');
  });

  it('opens the challenge only from loading', () => {
    expect(transitionChallengeStatus('loading', 'OPEN')).toBe('challenge');
    expect(transitionChallengeStatus('idle', 'OPEN')).toBe('idle');
  });

  it('resolves and fails only from an open challenge', () => {
    expect(transitionChallengeStatus('challenge', 'RESOLVED')).toBe('resolved');
    expect(transitionChallengeStatus('challenge', 'FAILED')).toBe('failed');
    expect(transitionChallengeStatus('loading', 'RESOLVED')).toBe('loading');
    expect(transitionChallengeStatus('loading', 'FAILED')).toBe('loading');
  });

  it('accepts every event from every status', () => {
    const statuses: ChallengeStatus[] = [
      'idle',
      'loading',
      'challenge',
      'failed',
      'resolved',
    ];
    const events: ChallengeEvent[] = ['TRIGGER', 'OPEN', 'RESOLVED', 'FAILED'];

    for (const status of statuses) {
      for (const event of events) {
        expect(() => transitionChallengeStatus(status, event)).not.toThrow();
      }
    }
  });
});
