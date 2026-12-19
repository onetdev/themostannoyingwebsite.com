import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  FEED_COST_PER_HEN_PER_MINUTE,
  LOAN_GARNISH_RATE,
  LOAN_MILESTONES,
} from './config';
import type { GameState, LoanMilestoneId } from './types';

export interface SaleProceeds {
  gross: number;
  wallet: number;
  garnish: number;
  milestones: LoanMilestoneId[];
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

/**
 * Applies a sale to the wallet and the farm loan, returning the gross, the
 * garnished amount and the amount that actually reached the player.
 */
export function applySaleProceeds(
  state: Pick<GameState, 'coins' | 'loan' | 'stats' | 'accounting'>,
  gross: number,
): SaleProceeds {
  const roundedGross = roundCurrency(gross);
  const rawGarnish =
    state.loan.remaining > 0 ? roundedGross * LOAN_GARNISH_RATE : 0;
  const garnish = roundCurrency(Math.min(state.loan.remaining, rawGarnish));
  const wallet = roundCurrency(roundedGross - garnish);

  state.coins = roundCurrency(state.coins + wallet);
  state.stats.coinsEarned += wallet;
  if (state.coins >= 0) {
    state.accounting.negativeStreak = 0;
    state.accounting.feedUnpaid = false;
    state.accounting.payrollUnpaid = false;
  }
  state.loan.remaining = roundCurrency(
    Math.max(0, state.loan.remaining - garnish),
  );
  state.loan.paid = roundCurrency(state.loan.paid + garnish);

  const milestones: LoanMilestoneId[] = [];
  for (
    let index = state.loan.milestonesReached;
    index < LOAN_MILESTONES.length;
    index += 1
  ) {
    const milestone = LOAN_MILESTONES[index];
    if (milestone && state.loan.paid >= milestone.threshold) {
      milestones.push(milestone.id);
      state.loan.milestonesReached = index + 1;
    } else {
      break;
    }
  }

  return {
    gross: roundedGross,
    wallet,
    garnish,
    milestones,
  };
}
