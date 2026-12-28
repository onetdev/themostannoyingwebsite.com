import type { CustomerPhase } from '#/game/types';
import {
  type CustomerEvent,
  transitionCustomerPhase,
} from './customer-phase-machine';

const phases: CustomerPhase[] = ['walking', 'waiting', 'leaving'];

describe('customer phase machine', () => {
  it('walks to a slot from waiting', () => {
    expect(transitionCustomerPhase('waiting', 'WALK_TO_SLOT')).toBe('walking');
    expect(transitionCustomerPhase('walking', 'WALK_TO_SLOT')).toBe('walking');
    expect(transitionCustomerPhase('leaving', 'WALK_TO_SLOT')).toBe('leaving');
  });

  it('waits after reaching the slot', () => {
    expect(transitionCustomerPhase('walking', 'REACHED_SLOT')).toBe('waiting');
    expect(transitionCustomerPhase('waiting', 'REACHED_SLOT')).toBe('waiting');
    expect(transitionCustomerPhase('leaving', 'REACHED_SLOT')).toBe('leaving');
  });

  it('leaves when served or giving up, only from waiting', () => {
    expect(transitionCustomerPhase('waiting', 'SERVED')).toBe('leaving');
    expect(transitionCustomerPhase('waiting', 'GAVE_UP')).toBe('leaving');
    expect(transitionCustomerPhase('walking', 'SERVED')).toBe('walking');
    expect(transitionCustomerPhase('leaving', 'GAVE_UP')).toBe('leaving');
  });

  it('accepts every event from every phase', () => {
    const events: CustomerEvent[] = [
      'WALK_TO_SLOT',
      'REACHED_SLOT',
      'SERVED',
      'GAVE_UP',
    ];

    for (const phase of phases) {
      for (const event of events) {
        expect(() => transitionCustomerPhase(phase, event)).not.toThrow();
      }
    }
  });
});
