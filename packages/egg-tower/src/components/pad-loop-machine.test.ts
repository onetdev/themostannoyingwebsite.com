import {
  type PadLoopEvent,
  type PadLoopMode,
  transitionPadLoopMode,
} from './pad-loop-machine';

const modes: PadLoopMode[] = ['none', 'dwell', 'bank'];

describe('pad loop mode machine', () => {
  it('starts dwelling from none or dwell, but keeps banking', () => {
    expect(transitionPadLoopMode('none', 'DWELL_STARTED')).toBe('dwell');
    expect(transitionPadLoopMode('dwell', 'DWELL_STARTED')).toBe('dwell');
    expect(transitionPadLoopMode('bank', 'DWELL_STARTED')).toBe('bank');
  });

  it('banks once the dwell completes from an active dwell', () => {
    expect(transitionPadLoopMode('dwell', 'DWELL_COMPLETED')).toBe('bank');
    expect(transitionPadLoopMode('bank', 'DWELL_COMPLETED')).toBe('bank');
    expect(transitionPadLoopMode('none', 'DWELL_COMPLETED')).toBe('none');
  });

  it('clears back to none', () => {
    expect(transitionPadLoopMode('none', 'DWELL_CLEARED')).toBe('none');
    expect(transitionPadLoopMode('dwell', 'DWELL_CLEARED')).toBe('none');
    expect(transitionPadLoopMode('bank', 'DWELL_CLEARED')).toBe('none');
  });

  it('accepts every event from every mode', () => {
    const events: PadLoopEvent[] = [
      'DWELL_STARTED',
      'DWELL_COMPLETED',
      'DWELL_CLEARED',
    ];

    for (const mode of modes) {
      for (const event of events) {
        expect(() => transitionPadLoopMode(mode, event)).not.toThrow();
      }
    }
  });
});
