import type { PickupTruckPhase } from '#/game/types';
import {
  type PickupTruckEvent,
  transitionPickupTruckPhase,
} from './truck-phase-machine';

const phases: PickupTruckPhase[] = [
  'away',
  'arriving',
  'parked',
  'loading',
  'leaving',
];

describe('pickup truck phase machine', () => {
  const expected: [PickupTruckPhase, PickupTruckEvent, PickupTruckPhase][] = [
    ['away', 'ARRIVAL_TIMER_ELAPSED', 'arriving'],
    ['arriving', 'ARRIVED', 'parked'],
    ['parked', 'PARK_TIMER_ELAPSED', 'loading'],
    ['loading', 'DEPART', 'leaving'],
    ['leaving', 'LEFT_FIELD', 'away'],
  ];

  it('advances along the configured path', () => {
    for (const [phase, event, next] of expected) {
      expect(transitionPickupTruckPhase(phase, event)).toBe(next);
    }
  });

  it('ignores events that do not belong to the current phase', () => {
    for (const [phase, event] of expected) {
      for (const other of phases) {
        if (other === phase) continue;
        expect(transitionPickupTruckPhase(other, event)).toBe(other);
      }
    }
  });

  it('accepts every event from every phase', () => {
    const events: PickupTruckEvent[] = [
      'ARRIVAL_TIMER_ELAPSED',
      'ARRIVED',
      'PARK_TIMER_ELAPSED',
      'DEPART',
      'LEFT_FIELD',
    ];

    for (const phase of phases) {
      for (const event of events) {
        expect(() => transitionPickupTruckPhase(phase, event)).not.toThrow();
      }
    }
  });
});
