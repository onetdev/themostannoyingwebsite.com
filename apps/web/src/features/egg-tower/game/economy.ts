import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  FEED_COST_PER_HEN_PER_MINUTE,
  LOAN_OFFER_ORDER,
  LOAN_OFFERS,
  MAX_LOANS,
} from './config';
import type {
  GameState,
  LoanMilestoneId,
  LoanOfferId,
  LoanState,
} from './types';

export interface SaleProceeds {
  gross: number;
  wallet: number;
  garnish: number;
  milestones: { offerId: LoanOfferId; milestoneId: LoanMilestoneId }[];
  remaining: number;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getTotalHens(state: Pick<GameState, 'coops'>): number {
  return state.coops.reduce(
    (total, coop) => total + (coop.unlocked ? coop.hens : 0),
    0,
  );
}

export function getFeedCostPerMinute(state: Pick<GameState, 'coops'>): number {
  return getTotalHens(state) * FEED_COST_PER_HEN_PER_MINUTE;
}

export function getPayrollPerMinute(
  state: Pick<GameState, 'automation'>,
): number {
  return AUTOMATION_ORDER.reduce((total, id) => {
    if (!state.automation[id]) {
      return total;
    }
    return total + AUTOMATION_DEFINITIONS[id].wagePerMinute;
  }, 0);
}

export function getTotalLoanRemaining(state: Pick<GameState, 'loans'>): number {
  return roundCurrency(
    state.loans.reduce((total, loan) => total + loan.remaining, 0),
  );
}

export function hasActiveLoan(state: Pick<GameState, 'loans'>): boolean {
  return state.loans.some((loan) => loan.remaining > 0.005);
}

export function hasTakenLoan(state: Pick<GameState, 'loans'>): boolean {
  return state.loans.length > 0;
}

export function areAllLoansPaidOff(state: Pick<GameState, 'loans'>): boolean {
  return state.loans.length > 0 && !hasActiveLoan(state);
}

export function getLoanOfferState(
  state: Pick<GameState, 'loans'>,
  offerId: LoanOfferId,
): LoanState | undefined {
  return state.loans.find((loan) => loan.id === offerId);
}

export function canTakeLoan(
  state: Pick<GameState, 'loans'>,
  offerId: LoanOfferId,
): boolean {
  if (state.loans.length >= MAX_LOANS) {
    return false;
  }
  return !state.loans.some((loan) => loan.id === offerId);
}

export function getAvailableLoanOffers(
  state: Pick<GameState, 'loans'>,
): LoanOfferId[] {
  return LOAN_OFFER_ORDER.filter((offerId) => canTakeLoan(state, offerId));
}

/** Adds a loan's principal to the wallet and records it as an unpaid loan. */
export function takeLoan(state: GameState, offerId: LoanOfferId): GameState {
  if (!canTakeLoan(state, offerId)) {
    return state;
  }
  const offer = LOAN_OFFERS[offerId];
  return {
    ...state,
    coins: roundCurrency(state.coins + offer.principal),
    loans: [
      ...state.loans,
      {
        id: offerId,
        remaining: offer.principal,
        paid: 0,
        milestonesReached: 0,
      },
    ],
  };
}

type MilestoneHit = { offerId: LoanOfferId; milestoneId: LoanMilestoneId };

function advanceLoanMilestones(
  loan: LoanState,
  milestones: MilestoneHit[],
): void {
  const offer = LOAN_OFFERS[loan.id];
  for (
    let index = loan.milestonesReached;
    index < offer.milestones.length;
    index += 1
  ) {
    const milestone = offer.milestones[index];
    if (milestone && loan.paid >= milestone.threshold - 0.005) {
      milestones.push({ offerId: loan.id, milestoneId: milestone.id });
      loan.milestonesReached = index + 1;
    } else {
      break;
    }
  }
}

/**
 * Applies a sale to the wallet and every unpaid loan, returning the gross, the
 * garnished amount and the amount that actually reached the player. Unpaid
 * loans take their garnish in the order they were taken.
 */
export function applySaleProceeds(
  state: Pick<GameState, 'coins' | 'loans' | 'stats' | 'accounting'>,
  gross: number,
): SaleProceeds {
  const roundedGross = roundCurrency(gross);
  let walletLeft = roundedGross;
  let totalGarnish = 0;
  const milestones: MilestoneHit[] = [];

  for (const loan of state.loans) {
    if (loan.remaining <= 0.005 || walletLeft <= 0) {
      continue;
    }
    const offer = LOAN_OFFERS[loan.id];
    const rawGarnish = roundCurrency(walletLeft * offer.garnishRate);
    const garnish = roundCurrency(Math.min(loan.remaining, rawGarnish));
    if (garnish <= 0) {
      continue;
    }
    loan.remaining = roundCurrency(Math.max(0, loan.remaining - garnish));
    loan.paid = roundCurrency(Math.min(offer.principal, loan.paid + garnish));
    walletLeft = roundCurrency(walletLeft - garnish);
    totalGarnish = roundCurrency(totalGarnish + garnish);
    advanceLoanMilestones(loan, milestones);
  }

  const wallet = roundCurrency(roundedGross - totalGarnish);
  state.coins = roundCurrency(state.coins + wallet);
  state.stats.coinsEarned += wallet;
  if (state.coins >= 0) {
    state.accounting.negativeStreak = 0;
    state.accounting.feedUnpaid = false;
    state.accounting.payrollUnpaid = false;
  }

  return {
    gross: roundedGross,
    wallet,
    garnish: totalGarnish,
    milestones,
    remaining: state.loans.reduce((total, loan) => total + loan.remaining, 0),
  };
}
