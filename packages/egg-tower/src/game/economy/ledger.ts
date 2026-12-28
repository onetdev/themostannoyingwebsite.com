import type { GameState } from '#/game/types';

export type AccountingLedger = GameState['accounting'];

/** Clears the per-day income/expense ledger (called at dawn rollover). */
export function clearDayLedger(accounting: AccountingLedger): void {
  accounting.incomeToday = 0;
  accounting.expenseToday = 0;
}

/** Adds cash income to today's ledger (sales, truck hauls). */
export function addIncome(accounting: AccountingLedger, amount: number): void {
  if (!Number.isFinite(amount) || amount <= 0) {
    return;
  }
  accounting.incomeToday =
    Math.round((accounting.incomeToday + amount) * 100) / 100;
}

/** Adds cash expense to today's ledger (wages, operating costs). */
export function addExpense(accounting: AccountingLedger, amount: number): void {
  if (!Number.isFinite(amount) || amount <= 0) {
    return;
  }
  accounting.expenseToday =
    Math.round((accounting.expenseToday + amount) * 100) / 100;
}

/** True when today's spending outruns today's income (HUD shows red). */
export function isNetBurn(accounting: AccountingLedger): boolean {
  return accounting.expenseToday > accounting.incomeToday;
}
