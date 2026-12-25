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
import { createInitialState, type GameState, GOALS } from '../game';
import { useEggTowerStore } from '../stores/egg-tower';
import { EggTowerGame } from './EggTowerGame';

let latestStateRef: React.RefObject<GameState> | null = null;
let latestOnPick: ((point: { x: number; z: number }) => void) | null = null;

const mockEmit = jest.fn();
jest.mock('@/platform/events/event-bus', () => ({
  emit: (...args: unknown[]) => mockEmit(...args),
}));

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));

jest.mock('next/dynamic', () => () => {
  const React = require('react');
  return function MockDynamic(props: {
    stateRef: React.RefObject<GameState>;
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
    mockEmit.mockReset();
    useEggTowerStore.setState({
      game: createInitialState(),
      hasHydrated: true,
    });
    window.localStorage.clear();
    latestStateRef = null;
    latestOnPick = null;
  });

  it('renders the HUD regions with starting cash and the overlay rail', () => {
    render(<EggTowerGame />);

    expect(screen.getByTestId('egg-tower-game')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-coins')).toHaveTextContent('$50.00');
    expect(screen.getByTestId('egg-tower-daily-expense')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-day-wheel')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-play-controls')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-overlay-help')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-overlay-rail')).toBeInTheDocument();
  });

  it('takes a loan from the loan drawer and adds the principal to cash', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    fireEvent.click(screen.getByTestId('egg-tower-overlay-loan'));
    fireEvent.click(screen.getByTestId('egg-tower-take-loan-small'));

    expect(latestStateRef?.current.loans).toEqual([
      { id: 'small', remaining: 1_000, paid: 0, milestonesReached: 0 },
    ]);
    expect(latestStateRef?.current.coins).toBe(1_050);
    await waitFor(() =>
      expect(screen.getByTestId('egg-tower-coins')).toHaveTextContent(
        '$1,050.00',
      ),
    );
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.loanTaken',
    );
  });

  it('claims a completed goal from the goals drawer and updates cash', async () => {
    const first = GOALS[0];
    if (!first) throw new Error('expected first goal');
    setStoreGame({
      stats: { ...initialState.stats, [first.stat]: first.target },
    });
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    expect(screen.getByTestId('egg-tower-goal-badge')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('egg-tower-overlay-goals'));
    fireEvent.click(screen.getByTestId('egg-tower-goal-claim'));

    expect(latestStateRef?.current.goalsCompleted).toBe(1);
    expect(latestStateRef?.current.coins).toBe(
      initialState.coins + first.reward,
    );
    await waitFor(() =>
      expect(screen.getByTestId('egg-tower-coins')).toHaveTextContent(
        `$${(initialState.coins + first.reward).toFixed(2)}`,
      ),
    );
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.goalClaimed',
    );
    expect(screen.queryByTestId('egg-tower-goal-badge')).toBeNull();
  });

  it('fires an employee from the staff drawer and clears the payroll', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());
    act(() => {
      if (latestStateRef) {
        latestStateRef.current = {
          ...latestStateRef.current,
          automation: {
            ...latestStateRef.current.automation,
            autoCollector: true,
          },
          employees: {
            ...latestStateRef.current.employees,
            autoCollector: {
              ...latestStateRef.current.employees.autoCollector,
              carriedRaw: 2,
            },
          },
        };
      }
    });

    fireEvent.click(screen.getByTestId('egg-tower-overlay-staff'));
    const fireButton = screen.findByTestId('egg-tower-fire-autoCollector');
    fireEvent.click(await fireButton);

    expect(latestStateRef?.current.automation.autoCollector).toBe(false);
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'automation.fired',
    );
  });

  it('explodes mad customers when the player types KABOOMERANG', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());
    const baseCustomer = latestStateRef?.current.market.customers[0];
    if (!baseCustomer) throw new Error('expected a customer');
    act(() => {
      if (latestStateRef) {
        latestStateRef.current = {
          ...latestStateRef.current,
          market: {
            ...latestStateRef.current.market,
            customers: [
              {
                ...baseCustomer,
                id: 2,
                phase: 'leaving',
                leaveReason: 'angry',
                served: false,
                x: -5,
                z: 7.4,
              },
            ],
          },
        };
      }
    });

    for (const key of 'KABOOMERANG') {
      fireEvent.keyDown(window, { key: key.toLowerCase() });
    }

    await waitFor(() =>
      expect(latestStateRef?.current.market.customers).toHaveLength(0),
    );
    expect(latestStateRef?.current.explosions).toHaveLength(1);
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatKaboomerang',
    );
  });

  it('shows negative cash in the top-left cash readout', () => {
    useEggTowerStore.setState({
      game: {
        ...initialState,
        coins: -12,
      },
    });
    render(<EggTowerGame />);

    expect(screen.getByTestId('egg-tower-coins')).toHaveTextContent('-$12.00');
  });

  it('restores the current game state from the store', async () => {
    const saved: GameState = {
      ...initialState,
      coins: 77,
      upgrades: { ...initialState.upgrades, harvester: 2 },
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
    fireEvent.click(screen.getByTestId('egg-tower-overlay-farm'));

    expect(screen.getByTestId('egg-tower-upgrade-kitchen')).toBeInTheDocument();
    expect(
      screen.getByTestId('egg-tower-upgrade-harvester'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-plot-0')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-skyscraper')).toBeInTheDocument();
    expect(
      screen.queryByTestId('egg-tower-upgrade-worker'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('egg-tower-buy-plot-1'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('egg-tower-unlock-autoCollector'),
    ).not.toBeInTheDocument();
  });

  it('syncs scene snapshots into the store on the persistence cadence', async () => {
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

    await waitFor(
      () => expect(useEggTowerStore.getState().game.coins).toBe(33),
      { timeout: 2500 },
    );
  });

  it('grants $50,000 when the player types the motherload cheat', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    for (const key of 'motherload') {
      fireEvent.keyDown(window, { key });
    }

    await waitFor(() =>
      expect(screen.getByTestId('egg-tower-coins')).toHaveTextContent(
        '$50,050.00',
      ),
    );
    expect(latestStateRef?.current.coins).toBe(50_050);
    expect(useEggTowerStore.getState().game.coins).toBe(50_050);
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatMotherload',
    );
  });

  it('grants $250,000 on hesoyam and toggles god mode on iddqd', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    for (const key of 'hesoyam') fireEvent.keyDown(window, { key });
    await waitFor(() => expect(latestStateRef?.current.coins).toBe(250_050));
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatHesoyam',
    );

    for (const key of 'IDDQD')
      fireEvent.keyDown(window, { key: key.toLowerCase() });
    await waitFor(() =>
      expect(latestStateRef?.current.cheats.godMode).toBe(true),
    );
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatIddqd',
    );
  });

  it('erases the loan when the player types TOOBIGTOFAIL', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    for (const key of 'toobigtofail') {
      fireEvent.keyDown(window, { key });
    }

    await waitFor(() =>
      expect(latestStateRef?.current.cheats.cheated).toBe(true),
    );
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatToobigtofail',
    );
    expect(latestStateRef?.current.loans).toEqual([]);
    expect(useEggTowerStore.getState().game.cheats.cheated).toBe(true);
  });

  it('toggles the midnight and noon clock locks from the keyboard', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    for (const key of 'WHATWEDOINTHESHADOWS') {
      fireEvent.keyDown(window, { key: key.toLowerCase() });
    }
    await waitFor(() =>
      expect(latestStateRef?.current.cheats.timeOverride).toBe('midnight'),
    );
    expect(latestStateRef?.current.cheats.cheated).toBe(true);
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatMidnightOn',
    );

    for (const key of 'ITSHIGHNOON') {
      fireEvent.keyDown(window, { key: key.toLowerCase() });
    }
    await waitFor(() =>
      expect(latestStateRef?.current.cheats.timeOverride).toBe('noon'),
    );
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatNoonOn',
    );

    for (const key of 'ITSHIGHNOON') {
      fireEvent.keyDown(window, { key: key.toLowerCase() });
    }
    await waitFor(() =>
      expect(latestStateRef?.current.cheats.timeOverride).toBeNull(),
    );
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatNoonOff',
    );
  });

  it('opens and closes the model showcase with YOUSPINMEROUND without cheating', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    for (const key of 'youspinmeround') {
      fireEvent.keyDown(window, { key });
    }

    expect(screen.getByTestId('egg-tower-showcase')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatShowcase',
    );
    expect(latestStateRef?.current.cheats.cheated).toBe(false);
    expect(useEggTowerStore.getState().game.cheats.cheated).toBe(false);

    fireEvent.click(screen.getByTestId('egg-tower-showcase-close'));
    expect(screen.queryByTestId('egg-tower-showcase')).toBeNull();

    for (const key of 'youspinmeround') {
      fireEvent.keyDown(window, { key });
    }
    expect(screen.getByTestId('egg-tower-showcase')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('egg-tower-showcase')).toBeNull();
  });

  it('shows the audio loading screen until preload settles', async () => {
    render(<EggTowerGame />);
    expect(screen.getByTestId('egg-tower-loading')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByTestId('egg-tower-loading')).toBeNull(),
    );
  });

  it('toggles the redpill debug overlay and announces it', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    for (const key of 'redpill') fireEvent.keyDown(window, { key });
    await waitFor(() =>
      expect(latestStateRef?.current.cheats.debugPaths).toBe(true),
    );
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatRedpillOn',
    );

    for (const key of 'redpill') fireEvent.keyDown(window, { key });
    await waitFor(() =>
      expect(latestStateRef?.current.cheats.debugPaths).toBe(false),
    );
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatRedpillOff',
    );
    expect(latestStateRef?.current.cheats.cheated).toBe(true);
  });

  it('toggles wired wireframe rendering and announces it', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    for (const key of 'wired') fireEvent.keyDown(window, { key });
    await waitFor(() =>
      expect(latestStateRef?.current.cheats.wireframe).toBe(true),
    );
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatWiredOn',
    );

    for (const key of 'wired') fireEvent.keyDown(window, { key });
    await waitFor(() =>
      expect(latestStateRef?.current.cheats.wireframe).toBe(false),
    );
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatWiredOff',
    );
    expect(latestStateRef?.current.cheats.cheated).toBe(true);
  });

  it('ignores the cheat while typing in a form field', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    for (const key of 'motherload') {
      fireEvent.keyDown(input, { key });
    }

    expect(latestStateRef?.current.coins).toBe(50);
    input.remove();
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

  it('closes an active side panel when opening the reset dialog', () => {
    render(<EggTowerGame />);

    fireEvent.click(screen.getByTestId('egg-tower-overlay-farm'));
    expect(screen.getByTestId('egg-tower-overlay-panel')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('egg-tower-reset'));
    expect(screen.getByTestId('egg-tower-reset-dialog')).toBeInTheDocument();
    expect(screen.queryByTestId('egg-tower-overlay-panel')).toBeNull();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.queryByTestId('egg-tower-reset-dialog'),
    ).not.toBeInTheDocument();
  });

  it('ignores keyboard movement when typing in a form field', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    fireEvent.keyDown(input, { key: 'w' });

    expect(latestStateRef?.current.worker.target).toBeNull();
    input.remove();
  });

  it('emits achievement progress for sold eggs but not after cheating', async () => {
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    act(() => {
      if (latestStateRef) {
        latestStateRef.current = {
          ...latestStateRef.current,
          stats: { ...latestStateRef.current.stats, eggsSold: 5 },
        };
      }
    });
    await waitFor(() =>
      expect(mockEmit).toHaveBeenCalledWith('egg-tower:achievement', {
        kind: 'eggs-sold',
        amount: 5,
      }),
    );

    mockEmit.mockReset();
    act(() => {
      if (latestStateRef) {
        latestStateRef.current = {
          ...latestStateRef.current,
          cheats: { ...latestStateRef.current.cheats, cheated: true },
          stats: { ...latestStateRef.current.stats, eggsSold: 12 },
        };
      }
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(mockEmit).not.toHaveBeenCalled();
  });

  it('rolls a fresh island seed when resetting the farm (keeps the rendered seed once)', async () => {
    const baseState = createInitialState(0x1111);
    setStoreGame({ ...baseState, islandSeed: 0x1111 });
    const resetGame = useEggTowerStore.getState().resetGame;
    resetGame(0x2222);
    expect(useEggTowerStore.getState().game.islandSeed).toBe(0x2222);
    expect(useEggTowerStore.getState().game.coins).toBe(50);
  });

  it('resets the farm through the store after confirmation', async () => {
    setStoreGame({ coins: 50 });
    render(<EggTowerGame />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    fireEvent.click(screen.getByTestId('egg-tower-reset'));
    expect(screen.getByTestId('egg-tower-reset-dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('egg-tower-reset-confirm'));

    expect(
      screen.queryByTestId('egg-tower-reset-dialog'),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.farmReset',
    );
    expect(useEggTowerStore.getState().game.coins).toBe(50);
    expect(latestStateRef?.current.coins).toBe(50);
  });
});

describe('EggTowerGame sound panel', () => {
  beforeEach(() => {
    mockEmit.mockReset();
    useEggTowerStore.setState({
      game: createInitialState(),
      hasHydrated: true,
    });
    window.localStorage.clear();
    latestStateRef = null;
    latestOnPick = null;
  });

  it('opens the sound panel with Music and SFX volume sliders at default levels', () => {
    render(<EggTowerGame />);

    fireEvent.click(screen.getByTestId('egg-tower-overlay-sound'));
    expect(screen.getByTestId('egg-tower-sound-panel')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-music-volume')).toHaveTextContent(
      '50%',
    );
    expect(screen.getByTestId('egg-tower-sfx-volume')).toHaveTextContent('70%');
    expect(
      screen.getByTestId('egg-tower-music-volume-slider'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('egg-tower-sfx-volume-slider'),
    ).toBeInTheDocument();
  });
});

describe('EggTowerGame progress panel', () => {
  beforeEach(() => {
    mockEmit.mockReset();
    useEggTowerStore.setState({
      game: createInitialState(),
      hasHydrated: true,
    });
    window.localStorage.clear();
    latestStateRef = null;
    latestOnPick = null;
  });

  it('renders progress graphs and the merged farm buildings tab', () => {
    useEggTowerStore.setState({
      game: {
        ...createInitialState(),
        stats: {
          ...createInitialState().stats,
          eggsLaid: 100,
          eggsCollected: 90,
          eggsCooked: 60,
          eggsSold: 80,
          eggsRotten: 5,
          eggsTrashed: 3,
          customersServed: 12,
        },
        loans: [
          { id: 'medium', remaining: 0, paid: 3_000, milestonesReached: 4 },
        ],
      },
    });
    render(<EggTowerGame />);

    expect(screen.queryByTestId('egg-tower-overlay-tower')).toBeNull();
    expect(screen.queryByTestId('egg-tower-overlay-coops')).toBeNull();
    expect(screen.queryByTestId('egg-tower-overlay-upgrades')).toBeNull();

    fireEvent.click(screen.getByTestId('egg-tower-overlay-farm'));
    expect(screen.getByTestId('egg-tower-skyscraper')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-plot-0')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-upgrade-kitchen')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('egg-tower-overlay-progress'));
    expect(screen.getByTestId('egg-tower-progress-funnel')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-progress-fate')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-progress-history')).toHaveTextContent(
      'progress.chartCollecting',
    );
    expect(
      screen.getByTestId('egg-tower-stat-customersServed'),
    ).toHaveTextContent('12');
    expect(screen.getByTestId('egg-tower-stat-eggsRotten')).toHaveTextContent(
      '5',
    );
  });
});
