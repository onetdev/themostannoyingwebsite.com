/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { createInitialState, type GameState } from '#/game';
import { CompanionsPanel } from './companions-panel';

jest.mock('use-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));

function stateWith(
  base: GameState,
  levels: Partial<GameState['purchases']>,
  coins = 0,
): GameState {
  return { ...base, coins, purchases: { ...base.purchases, ...levels } };
}

describe('CompanionsPanel', () => {
  it('lists the cat hire and the dog purchase with their own actions', () => {
    render(<CompanionsPanel state={createInitialState()} />);
    expect(screen.getByTestId('egg-tower-companion-cat')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-companion-dog')).toBeInTheDocument();
    // The dog is locked until the dog house exists.
    expect(
      screen.getByTestId('egg-tower-companion-dog-lock'),
    ).toBeInTheDocument();
  });

  it('buys the dog through the purchase station path once the house exists', () => {
    const onBuyStation = jest.fn();
    render(
      <CompanionsPanel
        state={stateWith(createInitialState(), { 'dog-house': 1 }, 100)}
        onBuyStation={onBuyStation}
      />,
    );
    fireEvent.click(screen.getByTestId('egg-tower-companion-dog-buy'));
    expect(onBuyStation).toHaveBeenCalledWith('dog');
  });

  it('fires the cat from its own panel entry', () => {
    const onFireEmployee = jest.fn();
    const base = createInitialState();
    render(
      <CompanionsPanel
        state={{ ...base, automation: { ...base.automation, cat: true } }}
        onFireEmployee={onFireEmployee}
      />,
    );
    fireEvent.click(screen.getByTestId('egg-tower-companion-cat-fire'));
    expect(onFireEmployee).toHaveBeenCalledWith('cat');
  });
});
