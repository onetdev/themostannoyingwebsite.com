/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { createInitialState } from '#/game';
import { GameHud } from './GameHud';

jest.mock('use-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));

function freshChickenFarm() {
  const state = createInitialState();
  return {
    ...state,
    coops: state.coops.map((coop, index) =>
      index === 0 ? { ...coop, unlocked: true, hens: 2, eggs: 1 } : coop,
    ),
  };
}

describe('GameHud v2 regions', () => {
  it('shows cash and daily expense in the top-left group', () => {
    const base = createInitialState();
    const state = {
      ...base,
      coins: 42.5,
      accounting: {
        ...base.accounting,
        incomeToday: 10,
        expenseToday: 25,
      },
    };
    render(<GameHud state={state} />);

    expect(screen.getByTestId('egg-tower-coins')).toHaveTextContent('$42.50');
    const expense = screen.getByTestId('egg-tower-daily-expense');
    expect(expense).toHaveTextContent('$25.00');
    // Expense > income -> red (net burn).
    expect(expense).toHaveAttribute('data-net-burn', 'true');
  });

  it('does not mark the daily expense red when income covers it', () => {
    const base = createInitialState();
    const state = {
      ...base,
      accounting: {
        ...base.accounting,
        incomeToday: 30,
        expenseToday: 10,
      },
    };
    render(<GameHud state={state} />);
    expect(screen.getByTestId('egg-tower-daily-expense')).toHaveAttribute(
      'data-net-burn',
      'false',
    );
  });

  it('shows the no-wheat status icon when hens are laying and the silo is empty', () => {
    render(<GameHud state={freshChickenFarm()} />);
    expect(screen.getByTestId('egg-tower-status-no-wheat')).toBeInTheDocument();
  });

  it('hides the no-wheat icon when the silo has wheat', () => {
    const base = createInitialState();
    const state = {
      ...base,
      coops: base.coops.map((coop, index) =>
        index === 0 ? { ...coop, unlocked: true, hens: 2 } : coop,
      ),
      buildings: {
        ...base.buildings,
        silo: { ...base.buildings.silo, wheat: 6 },
      },
    };
    render(<GameHud state={state} />);
    expect(screen.queryByTestId('egg-tower-status-no-wheat')).toBeNull();
  });

  it('shows the rubber status icons only while active', () => {
    const base = createInitialState();
    const { rerender } = render(
      <GameHud
        state={{
          ...base,
          marketingRemaining: 8,
          truck: { ...base.truck, phase: 'parked' },
        }}
      />,
    );
    expect(
      screen.getByTestId('egg-tower-status-marketing-active'),
    ).toHaveAttribute('data-flashing', 'true');
    expect(
      screen.getByTestId('egg-tower-status-truck-parking'),
    ).toBeInTheDocument();

    rerender(<GameHud state={base} />);
    expect(screen.queryByTestId('egg-tower-status-icons')).toBeNull();
  });

  it('renders the bottom-left event feed with the most recent entry first', () => {
    render(
      <GameHud
        state={createInitialState()}
        feedEntries={[
          { id: 1, key: 'hud.feed.truckArrived' },
          { id: 2, key: 'hud.feed.truckSold', values: { count: 12 } },
        ]}
      />,
    );
    expect(screen.getByTestId('egg-tower-event-feed-latest')).toHaveTextContent(
      'feed.truckSold',
    );
    fireEvent.click(screen.getByTestId('egg-tower-event-feed-pill'));
    const entries = screen.getAllByTestId('egg-tower-event-feed-entry');
    expect(entries).toHaveLength(2);
    expect(entries[0]).toHaveTextContent('feed.truckSold');
  });

  it('shows the days survived and a restart button on game over', () => {
    const onRestart = jest.fn();
    render(
      <GameHud
        state={{ ...createInitialState(), gameOver: true, day: 12 }}
        onRestart={onRestart}
      />,
    );
    expect(screen.getByTestId('egg-tower-game-over')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-game-over-days')).toHaveTextContent(
      'game.gameOverDays:{"days":12}',
    );
    fireEvent.click(screen.getByTestId('egg-tower-game-over-restart'));
    expect(onRestart).toHaveBeenCalledTimes(1);
  });

  it('renders the day-night wheel and pause/speed controls at bottom-centre', () => {
    render(<GameHud state={createInitialState()} />);
    expect(screen.getByTestId('egg-tower-day-wheel')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-play-controls')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-speed-1')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-speed-3')).toBeInTheDocument();
  });
});
