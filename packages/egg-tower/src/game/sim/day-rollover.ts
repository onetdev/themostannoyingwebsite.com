import { EGG_TOWER_CONFIG } from '#/config';
import { getPayrollPerMinute, roundCurrency } from '#/game/economy/economy';
import { addExpense, clearDayLedger } from '#/game/economy/ledger';
import type { GameState, SimulationEvent } from '#/game/types';

/**
 * Charges daily wages once per day. Wages are the only daily cash cost; hens
 * eat wheat from the silo instead. Keeps the negative-day streak and payoff
 * rule unchanged.
 */
function chargeDailyWages(state: GameState): void {
  const payroll = roundCurrency(getPayrollPerMinute(state));
  if (payroll <= 0) {
    state.accounting.payrollUnpaid = false;
    return;
  }
  addExpense(state.accounting, payroll);
  const payrollUnpaid = state.coins < payroll;
  state.coins = roundCurrency(state.coins - payroll);
  if (state.coins < 0) {
    state.accounting.payrollUnpaid = payrollUnpaid;
    const streakLimit = EGG_TOWER_CONFIG.economy.negativeStreakDays;
    state.accounting.negativeStreak = Math.min(
      streakLimit,
      state.accounting.negativeStreak + 1,
    );
    if (
      state.accounting.negativeStreak >= streakLimit &&
      !state.cheats.godMode
    ) {
      state.gameOver = true;
    }
  } else {
    state.accounting.negativeStreak = 0;
    state.accounting.payrollUnpaid = false;
  }
}

/**
 * Applies one or more dawn rollovers: each one starts a new day, resets the
 * daily ledger and charges that day's wages.
 */
export function rollOverDay(
  state: GameState,
  dawnsCrossed: number,
  events: SimulationEvent[] = [],
): void {
  for (let index = 0; index < dawnsCrossed; index += 1) {
    state.day += 1;
    clearDayLedger(state.accounting);
    chargeDailyWages(state);
    events.push({ type: 'day-rolled', day: state.day });
  }
}
