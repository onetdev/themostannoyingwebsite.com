import type { PurchaseStation } from '../game';
import { makeStationFormatter } from './models/station-label';

function station(overrides: Partial<PurchaseStation>): PurchaseStation {
  return {
    id: 'upgrade-worker',
    kind: 'upgrade',
    x: 0,
    z: 0,
    radius: 0.5,
    cost: 100,
    bank: 40,
    locked: true,
    ...overrides,
  };
}

describe('station formatter', () => {
  it('keeps the resolver locked label instead of dropping it', () => {
    const format = makeStationFormatter(() => ({
      title: 'Worker',
      lockedLabel: 'Verrouillé',
    }));
    expect(format(station({}))).toEqual({
      title: 'Worker',
      cost: '$60',
      lockedLabel: 'Verrouillé',
    });
  });

  it('formats the remaining cost from cost minus bank', () => {
    const format = makeStationFormatter(() => ({ title: 'T' }));
    const label = format(station({ cost: 250, bank: 0 }));
    expect(label.cost).toBe('$250');
    expect(label.lockedLabel).toBeUndefined();
  });
});
