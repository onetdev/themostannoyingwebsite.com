'use client';

import { Icon } from '@maw/ui-lib';
import { formatCompactCurrency, formatCurrency } from '@maw/utils/formatter';
import { type GameState, isNetBurn } from '#/game';
import { useTranslations } from '#/i18n/use-translations';
import { hasActionablePanel } from '../overlays/purchasable';

/**
 * Top-bar left group: cash and today's daily expense side by side in compact
 * form (`$47.7K`), with exact amounts and income in the hover tooltips. The
 * expense turns red only when the day's spending outruns the day's income.
 */
export function HudTopLeft({
  state,
  onOpenLoans,
  isLoansOpen = false,
}: {
  state: GameState;
  /** Opens the loans drawer; the cash pill doubles as the loan trigger. */
  onOpenLoans?: () => void;
  isLoansOpen?: boolean;
}) {
  const t = useTranslations();
  const isNegative = state.coins < 0;
  const isBurning = isNetBurn(state.accounting);
  const cashTitle = t('hud.cashTooltip', {
    amount: formatCurrency(state.coins),
  });
  const hasLoanAction = hasActionablePanel(state, 'loan');
  const cashBody = (
    <>
      <Icon icon="coins" aria-hidden className="size-4 shrink-0" />
      <span
        className={`font-semibold whitespace-nowrap tabular-nums ${
          isNegative ? 'text-destructive' : ''
        }`}
        data-testid="egg-tower-coins"
      >
        {formatCompactCurrency(state.coins)}
      </span>
      {hasLoanAction ? (
        <span
          className="bg-destructive size-2 shrink-0 rounded-full"
          data-testid="egg-tower-loans-dot"
          data-dot="actionable"
          aria-hidden
        />
      ) : null}
    </>
  );

  return (
    <div
      className="pointer-events-auto flex shrink-0 items-center gap-2"
      data-testid="egg-tower-hud-top-left"
    >
      {onOpenLoans ? (
        <button
          type="button"
          onClick={onOpenLoans}
          aria-label={t('hud.openLoans')}
          aria-expanded={isLoansOpen}
          title={cashTitle}
          data-testid="egg-tower-open-loans"
          className={`flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-sm transition-colors ${
            isLoansOpen
              ? 'bg-primary/15 text-primary'
              : 'hover:bg-foreground/10'
          } cursor-pointer`}
        >
          {cashBody}
        </button>
      ) : (
        <div
          className="flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-sm"
          title={cashTitle}
        >
          {cashBody}
        </div>
      )}
      <div
        className="flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs"
        title={t('hud.dailyExpenseTooltip', {
          expense: formatCurrency(state.accounting.expenseToday),
          income: formatCurrency(state.accounting.incomeToday),
        })}
        data-testid="egg-tower-daily-expense"
        data-net-burn={isBurning ? 'true' : 'false'}
      >
        <Icon
          icon="handHoldingDollar"
          aria-hidden
          className="size-3.5 shrink-0"
        />
        <span
          className={`font-medium whitespace-nowrap tabular-nums ${
            isBurning ? 'text-destructive' : 'text-muted-foreground'
          }`}
          data-testid="egg-tower-daily-expense-value"
        >
          {formatCompactCurrency(state.accounting.expenseToday)}
        </span>
      </div>
    </div>
  );
}
