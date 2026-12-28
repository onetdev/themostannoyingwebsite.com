import type { GameStats } from '#/game/types';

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
