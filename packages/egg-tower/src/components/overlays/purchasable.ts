import {
  canTakeLoan,
  type GameState,
  getPurchaseStations,
  hasActiveLoan,
  isStationAffordable,
} from '#/game';

/** Panels whose top-bar icon can show a red "something is actionable" dot. */
export type PurchasablePanel = 'tree' | 'staff' | 'loan' | 'companions';

/**
 * True when the panel behind the icon has at least one action the player can
 * take right now (buy/upgrade/hire/take/repay a loan). Derived from the same
 * station catalog the world pads and drawers use, so ownership, locks and
 * cooldowns never drift between map and HUD.
 */
export function hasActionablePanel(
  state: GameState,
  panel: PurchasablePanel,
): boolean {
  if (panel === 'loan') {
    const canBorrow = (['small', 'medium', 'large'] as const).some((offer) =>
      canTakeLoan(state, offer),
    );
    return canBorrow || (hasActiveLoan(state) && state.coins > 0);
  }
  const affordable = getPurchaseStations(state).filter(
    (station) => !station.locked && isStationAffordable(state, station),
  );
  if (panel === 'tree') {
    return affordable.some(
      (station) =>
        station.kind !== 'automation' && station.purchaseId !== undefined,
    );
  }
  if (panel === 'companions') {
    // The dog track and the cat hire are the two companion offers.
    return affordable.some(
      (station) =>
        station.purchaseId === 'dog' || station.id === 'automation-cat',
    );
  }
  return affordable.some((station) => station.kind === 'automation');
}
