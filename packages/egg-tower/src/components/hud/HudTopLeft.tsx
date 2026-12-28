'use client';

import { Icon } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { type GameState, isNetBurn } from '../../game';
import { useTranslations } from '../../i18n/use-translations';

/**
 * Top-left group: cash (icon + value) and today's daily expense (icon + value,
 * red only when the day's spending outruns the day's income).
 */
export function HudTopLeft({ state }: { state: GameState }) {
  const t = useTranslations();
  const isNegative = state.coins < 0;
  const isBurning = isNetBurn(state.accounting);

  return (
    <div className="flex flex-col gap-1" data-testid="egg-tower-hud-top-left">
      <div
        className="bg-background/80 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm shadow-sm backdrop-blur-sm"
        title={t('hud.cashTooltip', { amount: formatCurrency(state.coins) })}
      >
        <Icon icon="coins" aria-hidden className="size-4" />
        <span
          className={`font-semibold tabular-nums ${isNegative ? 'text-destructive' : ''}`}
          data-testid="egg-tower-coins"
        >
          {formatCurrency(state.coins)}
        </span>
      </div>
      <div
        className="bg-background/80 flex items-center gap-2 rounded-lg px-2.5 py-1 text-xs shadow-sm backdrop-blur-sm"
        title={t('hud.dailyExpenseTooltip', {
          expense: formatCurrency(state.accounting.expenseToday),
          income: formatCurrency(state.accounting.incomeToday),
        })}
        data-testid="egg-tower-daily-expense"
        data-net-burn={isBurning ? 'true' : 'false'}
      >
        <Icon icon="handHoldingDollar" aria-hidden className="size-3.5" />
        <span
          className={`font-medium tabular-nums ${
            isBurning ? 'text-destructive' : 'text-muted-foreground'
          }`}
          data-testid="egg-tower-daily-expense-value"
        >
          {formatCurrency(state.accounting.expenseToday)}
        </span>
      </div>
    </div>
  );
}
