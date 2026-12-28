import {
  isPreloadUnlocked,
  type PreloadEvent,
  type PreloadStatus,
  transitionPreloadStatus,
} from './preload-machine';

const statuses: PreloadStatus[] = ['loading', 'done', 'failed'];
const events: PreloadEvent[] = [
  'PRELOAD_SUCCEEDED',
  'PRELOAD_FAILED',
  'SAFETY_TIMEOUT',
];

describe('preload status machine', () => {
  it('unlocks as done on success or timeout', () => {
    expect(transitionPreloadStatus('loading', 'PRELOAD_SUCCEEDED')).toBe(
      'done',
    );
    expect(transitionPreloadStatus('loading', 'SAFETY_TIMEOUT')).toBe('done');
  });

  it('unlocks as failed when the audio preload fails', () => {
    expect(transitionPreloadStatus('loading', 'PRELOAD_FAILED')).toBe('failed');
  });

  it('is terminal once unlocked', () => {
    for (const status of ['done', 'failed'] as PreloadStatus[]) {
      for (const event of events) {
        expect(transitionPreloadStatus(status, event)).toBe(status);
      }
    }
  });

  it('reports whether the game UI is unlocked', () => {
    expect(statuses.map(isPreloadUnlocked)).toEqual([false, true, true]);
  });

  it('accepts every event from every status', () => {
    for (const status of statuses) {
      for (const event of events) {
        expect(() => transitionPreloadStatus(status, event)).not.toThrow();
      }
    }
  });
});
