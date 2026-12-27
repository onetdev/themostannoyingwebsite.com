import { GOALS, type GoalDefinition } from './config/goals';
import { roundCurrency } from './economy';
import type { GameState } from './types';

export type { GoalDefinition, GoalId, GoalStat } from './config/goals';
export { GOALS, TOTAL_GOALS } from './config/goals';

/** Goal at a ladder index, or undefined when the index is out of range. */
export function getGoalAt(index: number): GoalDefinition | undefined {
  return GOALS[index];
}

export interface GoalStatus {
  goal: GoalDefinition;
  /** Lifetime progress clamped to the goal target. */
  current: number;
  target: number;
  reward: number;
  /** True once the lifetime stat reached the target. */
  isComplete: boolean;
  /** True when the goal can be claimed right now (complete, not frozen). */
  isClaimable: boolean;
  /** True once no goals remain. */
  isAllDone: boolean;
  /** True when cheats permanently froze goal rewards. */
  isFrozen: boolean;
  /** Index of the active goal, or GOALS.length when everything is claimed. */
  index: number;
  /** Number of claimed goals. */
  claimed: number;
  total: number;
}

type GoalState = Pick<
  GameState,
  'stats' | 'goalsCompleted' | 'cheats' | 'gameOver'
>;

function claimedCount(state: GoalState): number {
  const raw = Math.round(state.goalsCompleted);
  if (!Number.isFinite(raw)) {
    return 0;
  }
  return Math.min(Math.max(raw, 0), GOALS.length);
}

/**
 * Derived state for the sequential goal ladder. `current` is lifetime progress
 * toward the active goal's target (never negative), independent of whether the
 * goal was already claimed.
 */
export function getGoalStatus(state: GoalState): GoalStatus {
  const claimed = claimedCount(state);
  const isFrozen = state.cheats.cheated;
  const goal = GOALS[claimed];
  if (!goal) {
    return {
      goal: GOALS[GOALS.length - 1] as GoalDefinition,
      current: 0,
      target: 0,
      reward: 0,
      isComplete: true,
      isClaimable: false,
      isAllDone: true,
      isFrozen,
      index: claimed,
      claimed,
      total: GOALS.length,
    };
  }
  const rawProgress = state.stats[goal.stat];
  const current = Math.min(
    Math.max(Number.isFinite(rawProgress) ? rawProgress : 0, 0),
    goal.target,
  );
  const isComplete = current >= goal.target;
  const isClaimable = isComplete && !isFrozen && !state.gameOver;
  return {
    goal,
    current,
    target: goal.target,
    reward: goal.reward,
    isComplete,
    isClaimable,
    isAllDone: false,
    isFrozen,
    index: claimed,
    claimed,
    total: GOALS.length,
  };
}

export interface GoalClaimResult {
  state: GameState;
  /** Cash paid out to the wallet, or 0 when the goal could not be claimed. */
  reward: number;
}

/**
 * Claims the active goal when it is complete and the save is not frozen
 * (cheated or game over). Rewards are flat cash added to the wallet and to
 * today's income ledger; they are not sales, so loans do not garnish them and
 * `stats.coinsEarned` is left untouched. Returns the same state when nothing
 * can be claimed.
 */
export function claimGoal(state: GameState): GoalClaimResult {
  const status = getGoalStatus(state);
  if (!status.isClaimable || status.reward <= 0) {
    return { state, reward: 0 };
  }
  const reward = roundCurrency(status.reward);
  return {
    state: {
      ...state,
      coins: roundCurrency(state.coins + reward),
      goalsCompleted: status.index + 1,
      accounting: {
        ...state.accounting,
        incomeToday: roundCurrency(state.accounting.incomeToday + reward),
      },
    },
    reward,
  };
}
