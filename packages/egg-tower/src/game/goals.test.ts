import { GOALS, TOTAL_GOALS } from './config/goals';
import { claimGoal, getGoalAt, getGoalStatus } from './goals';
import { createInitialState } from './sim/create-state';
import type { GameState } from './types';

function stateWithStats(
  overrides: Partial<GameState['stats']>,
  extra: Partial<GameState> = {},
): GameState {
  const base = createInitialState();
  return {
    ...base,
    ...extra,
    stats: { ...base.stats, ...overrides },
  };
}

describe('egg-tower goals', () => {
  it('defines a valid sequential ladder with unique ids and real stat keys', () => {
    const fresh = createInitialState();
    expect(GOALS.length).toBeGreaterThan(0);
    expect(TOTAL_GOALS).toBe(GOALS.length);
    expect(new Set(GOALS.map((goal) => goal.id)).size).toBe(GOALS.length);
    for (const goal of GOALS) {
      expect(goal.target).toBeGreaterThan(0);
      expect(goal.reward).toBeGreaterThan(0);
      expect(Object.hasOwn(fresh.stats, goal.stat)).toBe(true);
    }
  });

  it('starts with the first goal active and zero progress', () => {
    const status = getGoalStatus(createInitialState());
    expect(status.goal).toBe(GOALS[0]);
    expect(status.current).toBe(0);
    expect(status.isComplete).toBe(false);
    expect(status.isClaimable).toBe(false);
    expect(status.claimed).toBe(0);
    expect(status.total).toBe(GOALS.length);
    expect(status.isAllDone).toBe(false);
    expect(status.isFrozen).toBe(false);
  });

  it('clamps progress to the active goal target and marks it claimable', () => {
    const first = GOALS[0];
    if (!first) throw new Error('expected first goal');
    const partial = getGoalStatus(
      stateWithStats({ [first.stat]: first.target - 1 }),
    );
    expect(partial.current).toBe(first.target - 1);
    expect(partial.isClaimable).toBe(false);

    const done = getGoalStatus(stateWithStats({ [first.stat]: first.target }));
    expect(done.current).toBe(first.target);
    expect(done.isComplete).toBe(true);
    expect(done.isClaimable).toBe(true);

    const over = getGoalStatus(
      stateWithStats({ [first.stat]: first.target + 999 }),
    );
    expect(over.current).toBe(first.target);
  });

  it('claims the active goal once: coins + daily income, next goal becomes active', () => {
    const first = GOALS[0];
    if (!first) throw new Error('expected first goal');
    const initial = stateWithStats({ [first.stat]: first.target });
    const { state, reward } = claimGoal(initial);

    expect(reward).toBe(first.reward);
    expect(state.coins).toBe(initial.coins + first.reward);
    expect(state.accounting.incomeToday).toBe(first.reward);
    expect(state.stats.coinsEarned).toBe(initial.stats.coinsEarned);
    expect(state.goalsCompleted).toBe(1);

    const next = getGoalStatus(state);
    expect(next.goal).toBe(GOALS[1]);
    expect(next.claimed).toBe(1);

    // A second claim without progress toward the next goal is a no-op.
    const again = claimGoal(state);
    expect(again.reward).toBe(0);
    expect(again.state).toBe(state);
  });

  it('does not garnish goal rewards for loans', () => {
    const first = GOALS[0];
    if (!first) throw new Error('expected first goal');
    const initial = stateWithStats(
      { [first.stat]: first.target },
      {
        loans: [
          { id: 'small', remaining: 1_000, paid: 0, milestonesReached: 0 },
        ],
      },
    );
    const { state, reward } = claimGoal(initial);
    expect(reward).toBe(first.reward);
    expect(state.coins).toBe(initial.coins + first.reward);
    expect(state.loans).toEqual(initial.loans);
  });

  it('freezes rewards once the save is marked cheated', () => {
    const first = GOALS[0];
    if (!first) throw new Error('expected first goal');
    const initial = stateWithStats(
      { [first.stat]: first.target },
      {
        cheats: { ...createInitialState().cheats, cheated: true },
      },
    );
    const status = getGoalStatus(initial);
    expect(status.isComplete).toBe(true);
    expect(status.isFrozen).toBe(true);
    expect(status.isClaimable).toBe(false);
    const result = claimGoal(initial);
    expect(result.reward).toBe(0);
    expect(result.state).toBe(initial);
  });

  it('does not allow claiming during game over', () => {
    const first = GOALS[0];
    if (!first) throw new Error('expected first goal');
    const initial = stateWithStats(
      { [first.stat]: first.target },
      { gameOver: true },
    );
    expect(getGoalStatus(initial).isClaimable).toBe(false);
    expect(claimGoal(initial).state).toBe(initial);
  });

  it('walks the full ladder and reports all-done', () => {
    let state = createInitialState();
    for (const goal of GOALS) {
      state = {
        ...state,
        stats: { ...state.stats, [goal.stat]: goal.target },
      };
      const result = claimGoal(state);
      expect(result.reward).toBe(goal.reward);
      state = result.state;
    }
    const status = getGoalStatus(state);
    expect(status.isAllDone).toBe(true);
    expect(status.claimed).toBe(TOTAL_GOALS);
    expect(status.isClaimable).toBe(false);
    expect(claimGoal(state).state).toBe(state);
    expect(getGoalAt(TOTAL_GOALS)).toBeUndefined();
  });
});
