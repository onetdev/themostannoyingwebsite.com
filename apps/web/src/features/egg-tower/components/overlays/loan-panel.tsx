'use client';

import { Badge, Button, Icon, Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { useTranslations } from 'next-intl';
import {
  canTakeLoan,
  getLoanOfferState,
  getTotalLoanRemaining,
  LOAN_OFFER_ORDER,
  LOAN_OFFERS,
  type LoanOfferId,
} from '../../game';
import { type PanelProps, SectionCard } from './shared';

export function LoanOfferCard({
  state,
  offerId,
  onTakeLoan,
  onRepayLoan,
}: PanelProps & {
  offerId: LoanOfferId;
  onTakeLoan?: (offerId: LoanOfferId) => void;
  onRepayLoan?: (offerId: LoanOfferId, amount?: number) => void;
}) {
  const t = useTranslations('eggTower');
  const offer = LOAN_OFFERS[offerId];
  const taken = getLoanOfferState(state, offerId);
  const isActive = taken !== undefined && taken.remaining > 0.005;
  const isPaidOff = taken !== undefined && taken.remaining <= 0.005;
  const canTake = canTakeLoan(state, offerId);
  const ratePercent = Math.round(offer.garnishRate * 100);

  return (
    <SectionCard testId={`egg-tower-loan-${offerId}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
          <Icon icon="sackDollar" aria-hidden className="size-4 shrink-0" />
          <span className="break-words">
            {t(`loan.offer.${offerId}.label` as const)}
          </span>
        </span>
        <Badge
          variant={isActive ? 'outline' : isPaidOff ? 'default' : 'secondary'}
        >
          {isActive
            ? t('loan.remaining', {
                remaining: formatCurrency(taken.remaining),
              })
            : isPaidOff
              ? t('loan.paidOffBadge')
              : formatCurrency(offer.principal)}
        </Badge>
      </div>
      <p className="text-muted-foreground text-xs">
        {t(`loan.offer.${offerId}.description` as const)}
      </p>
      <span className="text-muted-foreground">
        {t('loan.garnish', { rate: ratePercent })}
      </span>
      {taken ? (
        <>
          <Progress
            value={taken.paid}
            max={offer.principal}
            aria-label={t('loan.principal', {
              principal: formatCurrency(offer.principal),
            })}
          />
          <span className="text-muted-foreground">
            {t('hud.paid', {
              paid: formatCurrency(taken.paid),
              principal: formatCurrency(offer.principal),
            })}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {offer.milestones.map((milestone, index) => {
              const reached = taken.milestonesReached > index;
              return (
                <Badge
                  key={milestone.id}
                  variant={reached ? 'default' : 'outline'}
                  data-testid={`egg-tower-milestone-${offerId}-${milestone.id}`}
                >
                  {t(`loan.milestone.${milestone.id}` as const)}
                </Badge>
              );
            })}
          </div>
        </>
      ) : null}
      {canTake && onTakeLoan ? (
        <Button
          type="button"
          size="sm"
          className="w-fit"
          onClick={() => onTakeLoan(offerId)}
          data-testid={`egg-tower-take-loan-${offerId}`}
        >
          {t('loan.take', { amount: formatCurrency(offer.principal) })}
        </Button>
      ) : null}
      {isActive && onRepayLoan ? (
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={state.coins <= 0}
            onClick={() => onRepayLoan(offerId)}
            data-testid={`egg-tower-repay-loan-${offerId}`}
          >
            {t('loan.repay', {
              amount: formatCurrency(Math.min(taken.remaining, state.coins)),
            })}
          </Button>
          {state.coins > 0 && state.coins < taken.remaining ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() =>
                onRepayLoan(
                  offerId,
                  Math.min(taken.remaining, state.coins * 0.5),
                )
              }
              data-testid={`egg-tower-repay-half-${offerId}`}
            >
              {t('loan.repayPartial')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </SectionCard>
  );
}

export function LoanPanel({
  state,
  onTakeLoan,
  onRepayLoan,
}: PanelProps & {
  onTakeLoan?: (offerId: LoanOfferId) => void;
  onRepayLoan?: (offerId: LoanOfferId, amount?: number) => void;
}) {
  const t = useTranslations('eggTower');
  const totalRemaining = getTotalLoanRemaining(state);
  const hasLoans = state.loans.length > 0;
  const allPaid = hasLoans && totalRemaining <= 0.005;

  return (
    <div className="flex flex-col gap-3 text-xs">
      <p className="text-muted-foreground">{t('loan.description')}</p>
      {hasLoans ? (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
          data-testid="egg-tower-loan"
        >
          <span className="font-medium">
            {allPaid
              ? t('loan.paidOff')
              : t('loan.total', {
                  remaining: formatCurrency(totalRemaining),
                })}
          </span>
          <Badge variant={allPaid ? 'default' : 'outline'}>
            {state.loans.length} / {LOAN_OFFER_ORDER.length}
          </Badge>
        </div>
      ) : (
        <p className="text-muted-foreground" data-testid="egg-tower-loan-none">
          {t('loan.none')}
        </p>
      )}
      {LOAN_OFFER_ORDER.map((offerId) => (
        <LoanOfferCard
          key={offerId}
          state={state}
          offerId={offerId}
          onTakeLoan={onTakeLoan}
          onRepayLoan={onRepayLoan}
        />
      ))}
    </div>
  );
}
