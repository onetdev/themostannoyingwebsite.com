import { economyConfig } from '#/config';
import type { DerivedStats } from '#/game/derived-stats';
import { LOAN_OFFERS } from '#/game/loans';
import { AUTOMATION_DEFINITIONS, AUTOMATION_ORDER } from '#/game/progression';
import type {
  GameState,
  LoanMilestoneId,
  LoanOfferId,
  LoanState,
  ProductId,
} from '#/game/types';
import { addIncome } from './ledger';

export function getPurchaseBankRampMultiplier(activeSeconds: number): number {
  const safeSeconds = Math.max(0, activeSeconds);
  return Math.min(
    economyConfig.purchaseBank.rampMaxMultiplier,
    1 + safeSeconds * economyConfig.purchaseBank.rampPerSecond,
  );
}

/** Each built data-center block adds 10% to every sale, up to 1.5x at level 5. */
export const DATA_CENTER_PRICE_MULTIPLIER_PER_LEVEL =
  economyConfig.dataCenter.priceMultiplierPerLevel;

export function getDataCenterPriceMultiplier(dataCenterLevel: number): number {
  const clamped = Math.min(
    Math.max(dataCenterLevel, 0),
    economyConfig.dataCenter.maxLevel,
  );
  return 1 + DATA_CENTER_PRICE_MULTIPLIER_PER_LEVEL * clamped;
}

/**
 * Sale price for one unit of a product. Prices come from the base-only derived
 * stats: no market/kitchen/worker level term is applied. Products that cannot
 * be sold at the stand (wheat, flour) and unknown ids are worth nothing.
 */
export function getProductSalePrice(
  derived: Pick<
    DerivedStats,
    | 'rawPrice'
    | 'cookedPrice'
    | 'breadPrice'
    | 'milkPrice'
    | 'cheesePrice'
    | 'butterPrice'
  >,
  product: ProductId,
): number {
  switch (product) {
    case 'rawEgg':
      return derived.rawPrice;
    case 'cookedEgg':
      return derived.cookedPrice;
    case 'bread':
      return derived.breadPrice;
    case 'milk':
      return derived.milkPrice;
    case 'cheese':
      return derived.cheesePrice;
    case 'butter':
      return derived.butterPrice;
    default:
      return 0;
  }
}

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
  if (state.loans.length >= economyConfig.maxLoans) {
    return false;
  }
  return !state.loans.some((loan) => loan.id === offerId);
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
  state: Pick<
    GameState,
    'coins' | 'loans' | 'stats' | 'accounting' | 'dataCenterLevel'
  >,
  gross: number,
): SaleProceeds {
  const roundedGross = roundCurrency(
    roundCurrency(gross) * getDataCenterPriceMultiplier(state.dataCenterLevel),
  );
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
  addIncome(state.accounting, wallet);
  if (state.coins >= 0) {
    state.accounting.negativeStreak = 0;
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

/**
 * Repays a loan immediately from the wallet. Without an explicit amount the
 * whole remaining balance is paid; with an amount, up to that many dollars (and
 * up to wallet cash) is paid. Returns the next state and the amount paid.
 */
export function repayLoan(
  state: GameState,
  offerId: LoanOfferId,
  amount?: number,
): { state: GameState; paid: number } {
  const loan = state.loans.find((entry) => entry.id === offerId);
  if (!loan || loan.remaining <= 0.005) {
    return { state, paid: 0 };
  }
  const offer = LOAN_OFFERS[offerId];
  const maxPayable = Math.min(loan.remaining, Math.max(0, state.coins));
  const requested =
    amount === undefined
      ? maxPayable
      : Math.min(maxPayable, Math.max(0, amount));
  const paid = roundCurrency(Math.min(maxPayable, requested));
  if (paid <= 0) {
    return { state, paid: 0 };
  }
  const remaining = roundCurrency(Math.max(0, loan.remaining - paid));
  const paidTotal = roundCurrency(Math.min(offer.principal, loan.paid + paid));
  let milestonesReached = loan.milestonesReached;
  while (
    milestonesReached < offer.milestones.length &&
    paidTotal >=
      (offer.milestones[milestonesReached]?.threshold ?? Infinity) - 0.005
  ) {
    milestonesReached += 1;
  }
  const coins = roundCurrency(state.coins - paid);
  return {
    state: {
      ...state,
      coins,
      loans: state.loans.map((entry) =>
        entry.id === offerId
          ? { ...entry, remaining, paid: paidTotal, milestonesReached }
          : entry,
      ),
      accounting:
        coins >= 0
          ? {
              ...state.accounting,
              negativeStreak: 0,
              payrollUnpaid: false,
            }
          : state.accounting,
    },
    paid,
  };
}
