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
import { createInitialState, type GameState } from '../game';
import { useEggTowerStore } from '../store';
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

function setStoreGame(overrides: Partial<GameState>) {
  const current = useEggTowerStore.getState().game;
  useEggTowerStore.setState({ game: { ...current, ...overrides } });
}

describe('EggTowerGame', () => {
  beforeEach(() => {
    useEggTowerStore.setState({
      game: createInitialState(),
      hasHydrated: true,
    });
    window.localStorage.clear();
    latestStateRef = null;
    latestOnPick = null;
  });

  it('renders the HUD with starting cash, loan and carrying capacity', () => {
    render(<EggTowerGame />);

    expect(screen.getByTestId('egg-tower-game')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-coins')).toHaveTextContent('$0.00');
    expect(screen.getByTestId('egg-tower-debt')).toHaveTextContent(
      '$25,000.00',
    );
    expect(screen.getByTestId('egg-tower-controls')).toHaveTextContent(
      'game.controls',
    );
    expect(screen.getByTestId('egg-tower-map-hint')).toHaveTextContent(
      'game.mapHint',
    );
  });

  it('restores the current game state from the store', async () => {
    const saved: GameState = {
      ...initialState,
      coins: 77,
      upgrades: { ...initialState.upgrades, worker: 2 },
      stats: { ...initialState.stats, eggsCollected: 9 },
    };
    useEggTowerStore.setState({ game: saved });

    render(<EggTowerGame />);

    await waitFor(() =>
      expect(screen.getByTestId('egg-tower-coins')).toHaveTextContent('$77.00'),
    );
  });

  it('shows upgrade status without purchase buttons', () => {
    render(<EggTowerGame />);
    fireEvent.click(screen.getByRole('button', { name: 'upgrades.show' }));

    expect(screen.getByTestId('egg-tower-upgrade-worker')).toBeInTheDocument();
    expect(
      screen.queryByTestId('egg-tower-buy-worker'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('egg-tower-buy-plot-1'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('egg-tower-unlock-autoCollector'),
    ).not.toBeInTheDocument();
  });

  it('syncs scene snapshots into the store', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    act(() => {
      if (latestStateRef) {
        latestStateRef.current = {
          ...latestStateRef.current,
          coins: 33,
        };
      }
    });

    await waitFor(() =>
      expect(useEggTowerStore.getState().game.coins).toBe(33),
    );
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

  it('resets the farm through the store after confirmation', async () => {
    setStoreGame({ coins: 50 });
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
    expect(useEggTowerStore.getState().game.coins).toBe(0);
    expect(latestStateRef?.current.coins).toBe(0);
  });
});
