import {
  type ClockEvent,
  type ClockPhase,
  isClockPausedPhase,
  transitionClockPhase,
} from './clock-controls-machine';

const phases: ClockPhase[] = ['running', 'paused', 'auto-paused'];

describe('clock controls machine', () => {
  it('toggles between running and paused, ignoring toggles while auto-paused', () => {
    expect(transitionClockPhase('running', { type: 'TOGGLE_PAUSE' })).toBe(
      'paused',
    );
    expect(transitionClockPhase('paused', { type: 'TOGGLE_PAUSE' })).toBe(
      'running',
    );
    expect(transitionClockPhase('auto-paused', { type: 'TOGGLE_PAUSE' })).toBe(
      'auto-paused',
    );
  });

  it('sets pause state unless an overlay owns the pause', () => {
    expect(
      transitionClockPhase('running', { type: 'SET_PAUSED', paused: true }),
    ).toBe('paused');
    expect(
      transitionClockPhase('running', { type: 'SET_PAUSED', paused: false }),
    ).toBe('running');
    expect(
      transitionClockPhase('auto-paused', {
        type: 'SET_PAUSED',
        paused: false,
      }),
    ).toBe('auto-paused');
  });

  it('auto-pauses on overlay open and returns to running on close', () => {
    expect(transitionClockPhase('running', { type: 'OVERLAY_OPENED' })).toBe(
      'auto-paused',
    );
    expect(transitionClockPhase('paused', { type: 'OVERLAY_OPENED' })).toBe(
      'auto-paused',
    );
    expect(
      transitionClockPhase('auto-paused', { type: 'OVERLAY_CLOSED' }),
    ).toBe('running');
    expect(transitionClockPhase('paused', { type: 'OVERLAY_CLOSED' })).toBe(
      'paused',
    );
  });

  it('reports whether the clock is paused', () => {
    expect(phases.map(isClockPausedPhase)).toEqual([false, true, true]);
  });

  it('accepts every event from every phase', () => {
    const events: ClockEvent[] = [
      { type: 'TOGGLE_PAUSE' },
      { type: 'SET_PAUSED', paused: true },
      { type: 'SET_PAUSED', paused: false },
      { type: 'OVERLAY_OPENED' },
      { type: 'OVERLAY_CLOSED' },
    ];

    for (const phase of phases) {
      for (const event of events) {
        expect(() => transitionClockPhase(phase, event)).not.toThrow();
      }
    }
  });
});
