'use client';

import { Badge, Icon } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { useTranslations } from 'next-intl';
import {
  DAY_NIGHT_CYCLE_SECONDS,
  type GameState,
  getCyclePhase,
  getDayNumber,
  getDayPhase,
  getDerivedStats,
  getFrontCustomer,
  getPayrollPerMinute,
  getPickupTruckLoad,
  getQueueCustomers,
  getSiloCapacity,
  getStandRottenTotal,
  getStandTotal,
  getTotalLoanRemaining,
  hasActiveLoan,
  isNight,
  PICKUP_TRUCK_CAPACITY,
} from '../game';

function DayCycleBadge({ state }: { state: GameState }) {
  const t = useTranslations('eggTower');
  const override = state.cheats.timeOverride;
  const dayPhase = getDayPhase(state.elapsed, override);
  const nightNow = isNight(state.elapsed, override);
  const cycleProgress = Math.round(
    getCyclePhase(state.elapsed, override) * 100,
  );
  const dayNumber = getDayNumber(state.elapsed);
  const cycleSecondsLeft = Math.ceil(
    DAY_NIGHT_CYCLE_SECONDS * (1 - getCyclePhase(state.elapsed, override)),
  );
  const cycleTooltip = override
    ? t('hud.dayCycleLocked', {
        phase: t(`hud.dayPhase.${dayPhase}` as const),
      })
    : t('hud.dayCycleTooltip', {
        day: dayNumber,
        seconds: cycleSecondsLeft,
      });

  return (
    <div
      className="bg-background/80 flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm shadow-sm backdrop-blur-sm"
      title={cycleTooltip}
      data-testid="egg-tower-day-cycle"
    >
      <Icon icon={nightNow ? 'moon' : 'sun'} aria-hidden />
      <span className="font-semibold">
        {t(`hud.dayPhase.${dayPhase}` as const)}
      </span>
      <span className="text-muted-foreground text-xs">
        {t('hud.dayNumber', { day: dayNumber })}
      </span>
      <span className="bg-muted relative h-1.5 w-16 overflow-hidden rounded-full">
        <span
          className="bg-primary absolute inset-y-0 left-0 rounded-full"
          style={{ width: `${cycleProgress}%` }}
        />
      </span>
    </div>
  );
}

function DebtBadge({ state }: { state: GameState }) {
  const t = useTranslations('eggTower');
  const activeLoans = state.loans.filter((loan) => loan.remaining > 0.005);
  const totalLoanRemaining = getTotalLoanRemaining(state);
  const hasLoans = hasActiveLoan(state);

  return (
    <div
      className="bg-background/80 flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm shadow-sm backdrop-blur-sm"
      title={
        hasLoans
          ? t('hud.debtTooltip', {
              count: activeLoans.length,
              remaining: formatCurrency(totalLoanRemaining),
            })
          : t('hud.noDebt')
      }
      data-testid="egg-tower-debt"
    >
      <Icon icon="sackDollar" aria-hidden />
      <span className="font-semibold">
        {hasLoans
          ? t('hud.debt', { remaining: formatCurrency(totalLoanRemaining) })
          : t('hud.noDebt')}
      </span>
    </div>
  );
}

function formatFrontOrder(
  state: GameState,
  t: ReturnType<typeof useTranslations>,
): string {
  const front = getFrontCustomer(state.market);
  if (!front) {
    return '';
  }
  return front.order
    .filter((line) => line.remaining > 0)
    .map((line) =>
      t('hud.orderItem', {
        count: line.remaining,
        product: t(`hud.product.${line.product}` as const),
      }),
    )
    .join(', ');
}

interface HudStatsBarProps {
  state: GameState;
  capacity: number;
  standCount: number;
  standCapacity: number;
  siloCapacity: number;
  payroll: number;
  totalLoanRemaining: number;
}

function HudStatsBar({
  state,
  capacity,
  standCount,
  standCapacity,
  siloCapacity,
  payroll,
  totalLoanRemaining,
}: HudStatsBarProps) {
  const t = useTranslations('eggTower');
  const silo = state.buildings.silo;
  const hasLoans = hasActiveLoan(state);

  return (
    <div
      className="bg-background/80 flex flex-wrap items-center gap-2 rounded-lg px-3 py-1.5 text-xs shadow-sm backdrop-blur-sm"
      title={t('hud.statsTooltip', {
        payroll: formatCurrency(payroll),
        remaining: formatCurrency(totalLoanRemaining),
      })}
    >
      <span>
        {t('hud.rawEggs')}: {state.worker.carriedRaw}
      </span>
      <span>
        {t('hud.cookedEggs')}: {state.worker.carriedCooked}
      </span>
      {state.worker.carriedRotten > 0 ? (
        <span className="text-error">
          {t('hud.rottenEggs', { count: state.worker.carriedRotten })}
        </span>
      ) : null}
      {state.worker.carriedWheat > 0 ? (
        <span data-testid="egg-tower-carried-wheat">
          {t('hud.wheat', {
            count: state.worker.carriedWheat,
            capacity,
          })}
        </span>
      ) : null}
      {state.worker.carriedMilk > 0 ? (
        <span>{t('hud.milk', { count: state.worker.carriedMilk })}</span>
      ) : null}
      {silo.built ? (
        <span data-testid="egg-tower-silo-count">
          {t('hud.silo', {
            count: Math.floor(silo.wheat),
            capacity: siloCapacity,
          })}
        </span>
      ) : null}
      <span>
        {t('hud.stand', {
          count: standCount,
          capacity: standCapacity,
        })}
      </span>
      {payroll > 0 ? (
        <span>{t('hud.payroll', { cost: formatCurrency(payroll) })}</span>
      ) : null}
      {hasLoans ? (
        <span className="text-muted-foreground">
          {t('loan.total', {
            remaining: formatCurrency(totalLoanRemaining),
          })}
        </span>
      ) : null}
    </div>
  );
}

function MarketingBadge({ secondsRemaining }: { secondsRemaining: number }) {
  const t = useTranslations('eggTower');
  const seconds = Math.ceil(secondsRemaining);

  return (
    <Badge
      variant="default"
      className="text-xs"
      title={t('hud.marketingTooltip', { seconds })}
      data-testid="egg-tower-marketing"
    >
      {t('hud.marketing', { seconds })}
    </Badge>
  );
}

function RequestTruckCooldownBadge({
  secondsRemaining,
}: {
  secondsRemaining: number;
}) {
  const t = useTranslations('eggTower');
  const seconds = Math.ceil(secondsRemaining);

  return (
    <Badge
      variant="outline"
      className="text-xs"
      title={t('hud.requestTruckTooltip', { seconds })}
      data-testid="egg-tower-request-truck"
    >
      {t('hud.requestTruck', { seconds })}
    </Badge>
  );
}

function HudCountdownBadges({
  marketingRemaining,
  requestTruckCooldown,
}: {
  marketingRemaining: number;
  requestTruckCooldown: number;
}) {
  return (
    <>
      {marketingRemaining > 0 ? (
        <MarketingBadge secondsRemaining={marketingRemaining} />
      ) : null}
      {requestTruckCooldown > 0 ? (
        <RequestTruckCooldownBadge secondsRemaining={requestTruckCooldown} />
      ) : null}
    </>
  );
}

export function GameHud({ state }: { state: GameState }) {
  const t = useTranslations('eggTower');
  const derived = getDerivedStats(state.upgrades);
  const carried =
    state.worker.carriedRaw +
    state.worker.carriedCooked +
    state.worker.carriedRotten +
    state.worker.carriedWheat +
    state.worker.carriedMilk;
  const front = getFrontCustomer(state.market);
  const frontOrder = formatFrontOrder(state, t);
  const queued = getQueueCustomers(state.market.customers).length;
  const standCount =
    getStandTotal(state.market.stand) + getStandRottenTotal(state.market.stand);
  const silo = state.buildings.silo;
  const siloCapacity = getSiloCapacity(silo.level);
  const hasLayingHens = state.coops.some(
    (coop) => coop.unlocked && coop.hens > 0,
  );
  const hasNoWheat = hasLayingHens && (!silo.built || silo.wheat <= 0.01);
  const totalLoanRemaining = getTotalLoanRemaining(state);
  const payroll = getPayrollPerMinute(state);
  const showFeedWarning = hasNoWheat;
  const showPayrollWarning = state.accounting.payrollUnpaid && payroll > 0;
  const showTruck = state.truck.phase !== 'away';
  const truckLoad = getPickupTruckLoad(state.truck);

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
          <DebtBadge state={state} />
          <DayCycleBadge state={state} />
          <HudCountdownBadges
            marketingRemaining={state.marketingRemaining}
            requestTruckCooldown={state.requestTruckCooldown}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <div
            className="bg-background/80 flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm shadow-sm backdrop-blur-sm"
            title={t('hud.queueTooltip', {
              count: queued,
              capacity: derived.queueCapacity,
            })}
          >
            <Icon icon="peopleLine" aria-hidden />
            <span>
              {t('hud.queue', {
                count: queued,
                capacity: derived.queueCapacity,
              })}
            </span>
          </div>
          <div
            className="bg-background/80 flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm shadow-sm backdrop-blur-sm"
            title={t('hud.carryingTooltip', {
              raw: state.worker.carriedRaw,
              cooked: state.worker.carriedCooked,
              rotten: state.worker.carriedRotten,
              wheat: state.worker.carriedWheat,
              milk: state.worker.carriedMilk,
              capacity: derived.capacity,
            })}
          >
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
        <HudStatsBar
          state={state}
          capacity={derived.capacity}
          standCount={standCount}
          standCapacity={derived.queueStandCapacity}
          siloCapacity={siloCapacity}
          payroll={payroll}
          totalLoanRemaining={totalLoanRemaining}
        />
        <div className="flex flex-wrap items-end gap-2">
          {showTruck ? (
            <Badge
              variant="default"
              className="text-xs"
              data-testid="egg-tower-truck"
            >
              {t('hud.truck', {
                count: truckLoad,
                capacity: PICKUP_TRUCK_CAPACITY,
              })}
            </Badge>
          ) : null}
          <Badge
            variant="secondary"
            className="text-xs"
            title={
              front
                ? t('hud.customerTooltip', { remaining: front.remaining })
                : t('hud.noCustomer')
            }
            data-testid="egg-tower-front-order"
          >
            {front
              ? t('hud.order', { order: frontOrder })
              : t('hud.noCustomer')}
          </Badge>
        </div>
      </div>
    </>
  );
}
