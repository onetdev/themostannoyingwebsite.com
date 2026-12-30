import {
  canTakeLoan,
  type GameState,
  getPurchaseStations,
  hasActiveLoan,
} from '#/game';

/** Panels whose top-bar icon can show a red "something is actionable" dot. */
export type PurchasablePanel = 'farm' | 'staff' | 'loan';

function isAffordable(
  state: GameState,
  station: { cost: number; bank: number },
): boolean {
  const remaining = Math.max(0, station.cost - station.bank);
  return remaining <= 0 || state.coins + 0.005 >= remaining;
}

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
    (station) => !station.locked && isAffordable(state, station),
  );
  if (panel === 'farm') {
    return affordable.some((station) => station.kind !== 'automation');
  }
  return affordable.some((station) => station.kind === 'automation');
}
