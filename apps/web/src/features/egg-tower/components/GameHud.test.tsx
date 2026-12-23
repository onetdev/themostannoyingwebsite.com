/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { createInitialState } from '../game';
import { GameHud } from './GameHud';

jest.mock('next-intl', () => ({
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

describe('GameHud v4 farm', () => {
  it('shows carried wheat, silo wheat and the no-wheat feed warning', () => {
    const base = createInitialState();
    const state = {
      ...base,
      worker: { ...base.worker, carriedWheat: 3, carriedMilk: 1 },
      buildings: {
        ...base.buildings,
        silo: { ...base.buildings.silo, wheat: 4 },
      },
    };
    render(<GameHud state={state} />);

    expect(screen.getByTestId('egg-tower-carried-wheat')).toHaveTextContent(
      'hud.wheat',
    );
    expect(screen.getByTestId('egg-tower-silo-count')).toHaveTextContent(
      'hud.silo',
    );
    expect(screen.queryByText(/hud\.corn/)).toBeNull();
  });

  it('shows the no-wheat warning when hens are laying and the silo is empty', () => {
    render(<GameHud state={freshChickenFarm()} />);

    expect(screen.getByTestId('egg-tower-feed-warning')).toHaveTextContent(
      'hud.unpaidFeed',
    );
  });

  it('hides the feed warning when the silo has wheat', () => {
    const base = createInitialState();
    const state = {
      ...base,
      buildings: {
        ...base.buildings,
        silo: { ...base.buildings.silo, wheat: 6 },
      },
    };
    render(<GameHud state={state} />);

    expect(screen.queryByTestId('egg-tower-feed-warning')).toBeNull();
  });

  it('shows the marketing countdown badge only while a campaign is active', () => {
    const base = createInitialState();
    const { rerender } = render(
      <GameHud state={{ ...base, marketingRemaining: 12.4 }} />,
    );
    expect(screen.getByTestId('egg-tower-marketing')).toHaveTextContent(
      'hud.marketing:{"seconds":13}',
    );

    rerender(<GameHud state={{ ...base, marketingRemaining: 0 }} />);
    expect(screen.queryByTestId('egg-tower-marketing')).toBeNull();
  });

  it('shows the request-truck cooldown badge only while cooling down', () => {
    const base = createInitialState();
    const { rerender } = render(
      <GameHud state={{ ...base, requestTruckCooldown: 17.2 }} />,
    );
    expect(screen.getByTestId('egg-tower-request-truck')).toHaveTextContent(
      'hud.requestTruck:{"seconds":18}',
    );

    rerender(<GameHud state={{ ...base, requestTruckCooldown: 0 }} />);
    expect(screen.queryByTestId('egg-tower-request-truck')).toBeNull();
  });

  it('renders fixed derived queue capacity', () => {
    render(<GameHud state={createInitialState()} />);

    expect(screen.getByText(/hud\.queue:/)).toHaveTextContent(
      'hud.queue:{"count":1,"capacity":3}',
    );
  });
});
