/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { createInitialState } from '#/game';
import { GOALS, TOTAL_GOALS } from '#/game/goals';
import { GoalsPanel } from './goals-panel';
import '@testing-library/jest-dom';

jest.mock('use-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));

function stateWithProgress(value: number, extra: Record<string, unknown> = {}) {
  const base = createInitialState();
  const first = GOALS[0];
  if (!first) throw new Error('expected first goal');
  return {
    ...base,
    ...extra,
    stats: { ...base.stats, [first.stat]: value },
  };
}

describe('Egg Tower goals panel', () => {
  it('shows the active goal, clamped progress and a disabled claim button', () => {
    render(<GoalsPanel state={createInitialState()} onClaimGoal={jest.fn()} />);

    const first = GOALS[0];
    if (!first) throw new Error('expected first goal');
    expect(
      screen.getByTestId(`egg-tower-goal-${first.id}`),
    ).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-goal-claim')).toBeDisabled();
    expect(
      screen.getByTestId('egg-tower-goal-progress-label'),
    ).toHaveTextContent(
      `goals.progress:${JSON.stringify({ current: 0, target: first.target })}`,
    );
    expect(screen.getByTestId('egg-tower-goal-upcoming')).toBeInTheDocument();
  });

  it('enables Claim once the target is reached and calls the handler', () => {
    const first = GOALS[0];
    if (!first) throw new Error('expected first goal');
    const onClaimGoal = jest.fn();
    render(
      <GoalsPanel
        state={stateWithProgress(first.target)}
        onClaimGoal={onClaimGoal}
      />,
    );

    const claim = screen.getByTestId('egg-tower-goal-claim');
    expect(claim).toBeEnabled();
    fireEvent.click(claim);
    expect(onClaimGoal).toHaveBeenCalledTimes(1);
  });

  it('freezes claiming and explains why when cheats were used', () => {
    const first = GOALS[0];
    if (!first) throw new Error('expected first goal');
    const base = createInitialState();
    render(
      <GoalsPanel
        state={stateWithProgress(first.target, {
          cheats: { ...base.cheats, cheated: true },
        })}
        onClaimGoal={jest.fn()}
      />,
    );

    expect(screen.getByTestId('egg-tower-goals-frozen')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-goal-claim')).toBeDisabled();
  });

  it('shows the all-done state once every goal is claimed', () => {
    render(
      <GoalsPanel
        state={{ ...createInitialState(), goalsCompleted: TOTAL_GOALS }}
        onClaimGoal={jest.fn()}
      />,
    );
    expect(screen.getByTestId('egg-tower-goal-all-done')).toBeInTheDocument();
    expect(screen.queryByTestId('egg-tower-goal-claim')).toBeNull();
    expect(screen.queryByTestId('egg-tower-goal-upcoming')).toBeNull();
  });
});
