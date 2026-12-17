/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  createInitialState,
  EGG_TOWER_SAVE_KEY,
  type GameState,
  loadSavedState,
  saveState,
} from '../game';
import { EggTowerGame } from './EggTowerGame';

let latestStateRef: React.MutableRefObject<GameState> | null = null;
let latestOnPick: ((point: { x: number; z: number }) => void) | null = null;

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));

jest.mock('next/dynamic', () => () => {
  const React = require('react');
  return function MockDynamic(props: {
    stateRef: React.MutableRefObject<GameState>;
    onPick: (point: { x: number; z: number }) => void;
  }) {
    latestStateRef = props.stateRef;
    latestOnPick = props.onPick;
    return React.createElement('canvas', { 'data-testid': 'egg-tower-canvas' });
  };
});

const initialState = createInitialState();

function setCoins(coins: number) {
  if (!latestStateRef) {
    throw new Error('Scene not mounted');
  }
  latestStateRef.current = { ...latestStateRef.current, coins };
}

describe('EggTowerGame', () => {
  beforeEach(() => {
    window.localStorage.clear();
    latestStateRef = null;
    latestOnPick = null;
  });

  it('renders the HUD with starting coins and carrying capacity', () => {
    render(<EggTowerGame />);

    expect(screen.getByTestId('egg-tower-game')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-coins')).toHaveTextContent('0');
    expect(screen.getByTestId('egg-tower-controls')).toHaveTextContent(
      'game.controls',
    );
  });

  it('restores saved progress from localStorage', () => {
    const saved: GameState = {
      ...initialState,
      coins: 77,
      upgrades: { ...initialState.upgrades, worker: 2 },
      stats: { ...initialState.stats, eggsCollected: 9 },
    };
    saveState(saved, window.localStorage);

    render(<EggTowerGame />);

    expect(screen.getByTestId('egg-tower-coins')).toHaveTextContent('77');
  });

  it('buys an upgrade when the player can afford it and announces it', async () => {
    render(<EggTowerGame />);
    await waitFor(() =>
      expect(screen.getByTestId('egg-tower-coins')).toBeTruthy(),
    );
    act(() => setCoins(30));
    // Let the HUD polling interval pick up the changed simulation state.
    await waitFor(() =>
      expect(screen.getByTestId('egg-tower-buy-worker')).toBeEnabled(),
    );

    fireEvent.click(screen.getByTestId('egg-tower-buy-worker'));

    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.upgradeBought',
    );
    expect(screen.getByTestId('egg-tower-buy-worker').textContent).toContain(
      'upgrades.buyFor',
    );
  });

  it('disables upgrade purchases when coins are insufficient', () => {
    render(<EggTowerGame />);

    expect(screen.getByTestId('egg-tower-buy-coop')).toBeDisabled();
  });

  it('unlocks automation once coins and progress requirements are met', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());
    act(() => {
      if (latestStateRef) {
        latestStateRef.current = {
          ...latestStateRef.current,
          coins: 100,
          stats: {
            ...latestStateRef.current.stats,
            eggsCollected: 8,
          },
        };
      }
    });

    const unlockButton = await screen.findByTestId(
      'egg-tower-unlock-autoCollector',
    );
    await waitFor(() => expect(unlockButton).toBeEnabled());
    fireEvent.click(unlockButton);

    expect(
      screen.queryByTestId('egg-tower-unlock-autoCollector'),
    ).not.toBeInTheDocument();
  });

  it('walks to a picked ground point and stops on keyboard input', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestOnPick).not.toBeNull());

    act(() => {
      latestOnPick?.({ x: 3, z: 2 });
    });

    expect(latestStateRef?.current.worker.target).toEqual({ x: 3, z: 2 });

    fireEvent.keyDown(window, { key: 'w' });
    expect(latestStateRef?.current.worker.target).toBeNull();
    fireEvent.keyUp(window, { key: 'w' });
  });

  it('opens and closes the reset dialog from the cancel button', () => {
    render(<EggTowerGame />);

    fireEvent.click(screen.getByTestId('egg-tower-reset'));
    expect(screen.getByTestId('egg-tower-reset-dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('egg-tower-reset-cancel'));
    expect(
      screen.queryByTestId('egg-tower-reset-dialog'),
    ).not.toBeInTheDocument();
  });

  it('ignores keyboard movement when typing in a form field', () => {
    render(<EggTowerGame />);
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    fireEvent.keyDown(input, { key: 'w' });

    expect(latestStateRef?.current.worker.target).toBeNull();
    input.remove();
  });

  it('resets the farm after confirmation and clears the saved state', async () => {
    saveState({ ...initialState, coins: 50 }, window.localStorage);
    render(<EggTowerGame />);

    fireEvent.click(screen.getByTestId('egg-tower-reset'));
    expect(screen.getByTestId('egg-tower-reset-dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('egg-tower-reset-confirm'));

    expect(
      screen.queryByTestId('egg-tower-reset-dialog'),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.farmReset',
    );
    expect(window.localStorage.getItem(EGG_TOWER_SAVE_KEY)).toBeNull();
    expect(loadSavedState(window.localStorage).coins).toBe(0);
  });
});
