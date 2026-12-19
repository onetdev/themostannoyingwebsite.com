'use client';

import { Badge, Icon } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { useTranslations } from 'next-intl';
import {
  type GameState,
  getDerivedStats,
  getFeedCostPerMinute,
  getFrontCustomer,
  getPayrollPerMinute,
  getQueueCustomers,
  LOAN_PRINCIPAL,
} from '../game';

export function GameHud({ state }: { state: GameState }) {
  const t = useTranslations('eggTower');
  const derived = getDerivedStats(state.upgrades);
  const carried = state.worker.carriedRaw + state.worker.carriedCooked;
  const front = getFrontCustomer(state.market);
  const queued = getQueueCustomers(state.market.customers).length;
  const standCount = state.market.stand.raw + state.market.stand.cooked;
  const feedCost = getFeedCostPerMinute(state);
  const payroll = getPayrollPerMinute(state);
  const showFeedWarning = state.accounting.feedUnpaid;
  const showPayrollWarning = state.accounting.payrollUnpaid && payroll > 0;

  const isNegative = state.coins < 0;
  const streak = state.accounting.negativeStreak;

  return (
    <>
      {state.gameOver ? (
        <div
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/60 p-6 text-center text-white"
          role="alert"
          data-testid="egg-tower-game-over"
        >
          <h2 className="text-2xl font-bold">{t('game.gameOverTitle')}</h2>
          <p className="max-w-sm text-sm">{t('game.gameOverDescription')}</p>
        </div>
      ) : null}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 p-3">
        <div className="flex flex-wrap gap-2">
          <div className="flex flex-col items-start gap-1">
            <div className="bg-background/80 flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm shadow-sm backdrop-blur-sm">
              <Icon icon="coins" aria-hidden />
              <span
                className={`font-semibold ${isNegative ? 'text-destructive' : ''}`}
                data-testid="egg-tower-coins"
              >
                {formatCurrency(state.coins)}
              </span>
              <span className="text-muted-foreground">{t('hud.coins')}</span>
            </div>
            <div
              className="flex items-center gap-1.5 px-3"
              role="img"
              aria-label={t('hud.negativeStreak', { count: streak })}
              data-testid="egg-tower-negative-streak"
            >
              {[0, 1, 2].map((index) => {
                const isOverdue = index < streak;
                return (
                  <span
                    key={index}
                    className={`size-2 rounded-full border ${
                      isOverdue
                        ? 'border-destructive bg-destructive'
                        : 'border-border bg-white'
                    }`}
                    data-testid={`egg-tower-negative-dot-${index}`}
                    data-overdue={isOverdue ? 'true' : 'false'}
                  />
                );
              })}
            </div>
          </div>
          <div className="bg-background/80 flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm shadow-sm backdrop-blur-sm">
            <Icon icon="sackDollar" aria-hidden />
            <span className="font-semibold" data-testid="egg-tower-debt">
              {t('hud.debt', {
                remaining: formatCurrency(state.loan.remaining),
              })}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="bg-background/80 flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm shadow-sm backdrop-blur-sm">
            <Icon icon="peopleLine" aria-hidden />
            <span>
              {t('hud.queue', {
                count: queued,
                capacity: derived.queueCapacity,
              })}
            </span>
          </div>
          <div className="bg-background/80 flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm shadow-sm backdrop-blur-sm">
            <Icon icon="basket" aria-hidden />
            <span>
              {t('hud.carrying', {
                count: carried,
                capacity: derived.capacity,
              })}
            </span>
          </div>
        </div>
      </div>

      {showFeedWarning || showPayrollWarning ? (
        <div className="pointer-events-none absolute inset-x-0 top-14 flex flex-col items-center gap-1 p-2">
          {showFeedWarning ? (
            <Badge variant="secondary" data-testid="egg-tower-feed-warning">
              {t('hud.unpaidFeed')}
            </Badge>
          ) : null}
          {showPayrollWarning ? (
            <Badge variant="secondary" data-testid="egg-tower-payroll-warning">
              {t('hud.unpaidPayroll')}
            </Badge>
          ) : null}
        </div>
      ) : null}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 p-3">
        <div className="bg-background/80 flex flex-wrap items-center gap-2 rounded-lg px-3 py-1.5 text-xs shadow-sm backdrop-blur-sm">
          <span>
            {t('hud.rawEggs')}: {state.worker.carriedRaw}
          </span>
          <span>
            {t('hud.cookedEggs')}: {state.worker.carriedCooked}
          </span>
          <span>
            {t('hud.stand', {
              count: standCount,
              capacity: derived.queueStandCapacity,
            })}
          </span>
          <span>{t('hud.feed', { cost: formatCurrency(feedCost) })}</span>
          {payroll > 0 ? (
            <span>{t('hud.payroll', { cost: formatCurrency(payroll) })}</span>
          ) : null}
          <span className="text-muted-foreground">
            {t('loan.principal', {
              principal: formatCurrency(LOAN_PRINCIPAL),
            })}
          </span>
        </div>
        <Badge variant="secondary" className="text-xs">
          {front
            ? t('hud.customer', { remaining: front.remaining })
            : t('hud.noCustomer')}
        </Badge>
      </div>
    </>
  );
}
