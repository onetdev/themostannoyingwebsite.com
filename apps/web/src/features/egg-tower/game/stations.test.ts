import { hasActiveLoan, takeLoan } from './economy';
import { createInitialState } from './sim/create-state';
import { getPurchaseStations } from './stations';
import type { GameState } from './types';

function dataCenterLocked(state: GameState): boolean {
  const station = getPurchaseStations(state).find(
    (entry) => entry.id === 'data-center',
  );
  if (!station) {
    throw new Error('expected the data-center pad');
  }
  return station.locked;
}

describe('egg tower automation and loan pads', () => {
  it('offers a trash collector pad once the laying requirement is met', () => {
    const state = createInitialState();
    const lockedPad = getPurchaseStations(state).find(
      (station) => station.id === 'automation-autoTrash',
    );
    expect(lockedPad?.locked).toBe(true);
    expect(lockedPad?.cost).toBe(180);

    const qualified: GameState = {
      ...state,
      stats: { ...state.stats, eggsLaid: 20 },
    };
    const unlockedPad = getPurchaseStations(qualified).find(
      (station) => station.id === 'automation-autoTrash',
    );
    expect(unlockedPad?.locked).toBe(false);
  });

  it('keeps the data center locked until a taken loan is repaid', () => {
    const state = createInitialState();
    expect(dataCenterLocked(state)).toBe(true);

    const indebted = takeLoan(state, 'small');
    expect(hasActiveLoan(indebted)).toBe(true);
    expect(dataCenterLocked(indebted)).toBe(true);

    const repaid: GameState = {
      ...indebted,
      loans: indebted.loans.map((loan) => ({
        ...loan,
        remaining: 0,
        paid: loan.remaining,
      })),
    };
    expect(dataCenterLocked(repaid)).toBe(false);
  });
});
