import type { WeaselPhase } from '#/game/types';
import {
  transitionWeaselPhase,
  type WeaselEvent,
} from './weasel-phase-machine';

const phases: WeaselPhase[] = ['digging', 'grabbing', 'retreating'];

describe('weasel phase machine', () => {
  it('digs then grabs', () => {
    expect(transitionWeaselPhase('digging', 'DIG_COMPLETE')).toBe('grabbing');
    expect(transitionWeaselPhase('grabbing', 'DIG_COMPLETE')).toBe('grabbing');
    expect(transitionWeaselPhase('retreating', 'DIG_COMPLETE')).toBe(
      'retreating',
    );
  });

  it('retreats after a completed grab', () => {
    expect(transitionWeaselPhase('grabbing', 'GRAB_COMPLETE')).toBe(
      'retreating',
    );
    expect(transitionWeaselPhase('digging', 'GRAB_COMPLETE')).toBe('digging');
    expect(transitionWeaselPhase('retreating', 'GRAB_COMPLETE')).toBe(
      'retreating',
    );
  });

  it('aborts into retreating from any active phase', () => {
    expect(transitionWeaselPhase('digging', 'ABORT')).toBe('retreating');
    expect(transitionWeaselPhase('grabbing', 'ABORT')).toBe('retreating');
    expect(transitionWeaselPhase('retreating', 'ABORT')).toBe('retreating');
  });

  it('accepts every event from every phase', () => {
    const events: WeaselEvent[] = ['DIG_COMPLETE', 'GRAB_COMPLETE', 'ABORT'];

    for (const phase of phases) {
      for (const event of events) {
        expect(() => transitionWeaselPhase(phase, event)).not.toThrow();
      }
    }
  });
});
