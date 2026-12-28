import { roundCurrency } from './economy';
import type { GameState, GameStats } from './types';

/** Lifetime stat a progression goal reads. */
export type GoalStat = keyof GameStats;

export type GoalId =
  | 'collect-eggs-1'
  | 'harvest-wheat-1'
  | 'cook-eggs-1'
  | 'serve-customers-1'
  | 'sell-eggs-1'
  | 'bake-bread-1'
  | 'collect-milk-1'
  | 'ship-eggs-1'
  | 'make-cheese-1'
  | 'serve-customers-2';

export interface GoalDefinition {
  id: GoalId;
  stat: GoalStat;
  target: number;
  /** Flat cash reward, added to the wallet when claimed. */
  reward: number;
}

/**
 * Sequential progression ladder. Only the first unclaimed goal is active; the
 * player claims it manually once its lifetime stat reaches the target. Rewards
 * are not sales, so they are never loan-garnished and do not count toward
 * `stats.coinsEarned`.
 */
export const GOALS: readonly GoalDefinition[] = [
  {
    id: 'collect-eggs-1',
    stat: 'eggsCollected',
    target: 10,
    reward: 15,
  },
  {
    id: 'harvest-wheat-1',
    stat: 'wheatHarvested',
    target: 10,
    reward: 15,
  },
  {
    id: 'cook-eggs-1',
    stat: 'eggsCooked',
    target: 10,
    reward: 20,
  },
  {
    id: 'serve-customers-1',
    stat: 'customersServed',
    target: 10,
    reward: 25,
  },
  {
    id: 'sell-eggs-1',
    stat: 'eggsSold',
    target: 25,
    reward: 30,
  },
  {
    id: 'bake-bread-1',
    stat: 'breadBaked',
    target: 5,
    reward: 40,
  },
  {
    id: 'collect-milk-1',
    stat: 'milkCollected',
    target: 10,
    reward: 40,
  },
  {
    id: 'ship-eggs-1',
    stat: 'eggsShipped',
    target: 20,
    reward: 50,
  },
  {
    id: 'make-cheese-1',
    stat: 'cheeseMade',
    target: 5,
    reward: 50,
  },
  {
    id: 'serve-customers-2',
    stat: 'customersServed',
    target: 50,
    reward: 100,
  },
];

export const TOTAL_GOALS = GOALS.length;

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
