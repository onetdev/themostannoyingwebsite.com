/**
 * @jest-environment jsdom
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { useState } from 'react';
import { createInitialState, type GameState } from '#/game';
import { GOALS } from '#/game/goals';
import { useClockControls } from '#/stores/clock-controls';
import { useEggTowerStore } from '#/stores/egg-tower';
import { EggTowerGame, type EggTowerGameProps } from './EggTowerGame';
import '@testing-library/jest-dom';
import type { EggTowerSceneProps } from './EggTowerScene';

let latestStateRef: React.RefObject<GameState> | null = null;
let latestOnPick: ((point: { x: number; z: number }) => void) | null = null;
let latestOnFallback: (() => void) | null = null;

const mockOnAchievement = jest.fn();
const mockOnEnableSoundChange = jest.fn();

jest.mock('#/render/glb/preload', () => ({
  preloadGltfModels: async () => ({ failed: [] }),
}));

jest.mock('use-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));

function MockScene(props: EggTowerSceneProps) {
  latestStateRef = props.stateRef;
  latestOnPick = props.onPick;
  latestOnFallback = props.onFallback;
  return <canvas data-testid="egg-tower-canvas" tabIndex={0} />;
}

function GameHarness(overrides: Partial<EggTowerGameProps> = {}) {
  const [enableSound, setEnableSound] = useState(true);
  return (
    <EggTowerGame
      sceneComponent={MockScene}
      enableSound={enableSound}
      onEnableSoundChange={(next) => {
        setEnableSound(next);
        mockOnEnableSoundChange(next);
      }}
      onAchievement={mockOnAchievement}
      {...overrides}
    />
  );
}

const initialState = createInitialState();

function gameFrame() {
  return screen.getByTestId('egg-tower-frame');
}

function setStoreGame(overrides: Partial<GameState>) {
  const current = useEggTowerStore.getState().game;
  useEggTowerStore.setState({ game: { ...current, ...overrides } });
}

describe('EggTowerGame', () => {
  beforeEach(() => {
    mockOnAchievement.mockReset();
    mockOnEnableSoundChange.mockReset();
    useEggTowerStore.setState({
      game: createInitialState(),
      hasHydrated: true,
    });
    useClockControls.setState({
      phase: 'running',
      pausedBeforeModal: false,
      pausedBeforeOverlay: false,
      speed: 1,
    });
    window.localStorage.clear();
    latestStateRef = null;
    latestOnPick = null;
    latestOnFallback = null;
  });

  it('renders the HUD and reflects stored or negative balances', async () => {
    render(<GameHarness />);
    expect(screen.getByTestId('egg-tower-game')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-coins')).toHaveTextContent('$50.00');
    expect(screen.getByTestId('egg-tower-daily-expense')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-day-wheel')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-play-controls')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-settings-toggle')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-overlay-rail')).toBeInTheDocument();
    cleanup();
    useEggTowerStore.setState({
      game: {
        ...initialState,
        coins: -12,
      },
    });
    render(<GameHarness />);
    await waitFor(() =>
      expect(screen.queryByTestId('egg-tower-loading')).toBeNull(),
    );
    expect(screen.getByTestId('egg-tower-coins')).toHaveTextContent('-$12.00');
    {
      cleanup();
      const saved: GameState = {
        ...initialState,
        coins: 77,
        purchases: { ...initialState.purchases, harvester: 2 },
        stats: { ...initialState.stats, eggsCollected: 9 },
      };
      useEggTowerStore.setState({ game: saved });
      render(<GameHarness />);
      await waitFor(() =>
        expect(screen.queryByTestId('egg-tower-loading')).toBeNull(),
      );
      await waitFor(() =>
        expect(screen.getByTestId('egg-tower-coins')).toHaveTextContent(
          '$77.00',
        ),
      );
    }
  });

  it('takes a loan from the loan drawer and adds the principal to cash', async () => {
    render(<GameHarness />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    fireEvent.click(screen.getByTestId('egg-tower-open-loans'));
    fireEvent.click(screen.getByTestId('egg-tower-take-loan-small'));

    expect(latestStateRef?.current.loans).toEqual([
      { id: 'small', remaining: 1_000, paid: 0, milestonesReached: 0 },
    ]);
    expect(latestStateRef?.current.coins).toBe(1_050);
    await waitFor(() =>
      expect(screen.getByTestId('egg-tower-coins')).toHaveTextContent('$1.1K'),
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
    render(<GameHarness />);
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
    render(<GameHarness />);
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
    render(<GameHarness />);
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
      fireEvent.keyDown(gameFrame(), { key: key.toLowerCase() });
    }

    await waitFor(() =>
      expect(latestStateRef?.current.market.customers).toHaveLength(0),
    );
    expect(latestStateRef?.current.explosions).toHaveLength(1);
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatKaboomerang',
    );
  });

  it('opens the purchase tree instead of a farm drawer', () => {
    render(<GameHarness />);
    expect(screen.queryByTestId('egg-tower-overlay-farm')).toBeNull();
    fireEvent.click(screen.getByTestId('egg-tower-overlay-tree'));

    expect(screen.getByTestId('egg-tower-purchase-tree')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-tree-node-barn')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-tree-node-silo')).toBeInTheDocument();
    expect(
      screen.getByTestId('egg-tower-tree-node-data-center'),
    ).toBeInTheDocument();
  });

  it('syncs scene snapshots into the store on the persistence cadence', async () => {
    render(<GameHarness />);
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

  it('keeps committing snapshots while the scene advances every tick', async () => {
    render(<GameHarness />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    // Mimic the real scene: a fresh snapshot object every tick, which makes
    // the HUD re-render on every poll.
    const ticker = setInterval(() => {
      const ref = latestStateRef;
      if (!ref?.current) return;
      ref.current = { ...ref.current, elapsed: ref.current.elapsed + 0.1 };
    }, 40);
    try {
      await waitFor(
        () =>
          expect(useEggTowerStore.getState().game.elapsed).toBeGreaterThan(0),
        { timeout: 3000 },
      );
    } finally {
      clearInterval(ticker);
    }
  });

  it('does not rewind the scene ref when the store echoes a committed snapshot', async () => {
    render(<GameHarness />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    const ref = latestStateRef;
    if (!ref?.current) {
      throw new Error('scene ref not mounted');
    }
    const committed = { ...ref.current, elapsed: 4 };
    const advanced = { ...committed, elapsed: 4.2 };
    act(() => {
      ref.current = committed;
      // Commit through the page-hide path, then let the scene tick past it
      // before the store echo re-renders the shell.
      window.dispatchEvent(new Event('pagehide'));
      ref.current = advanced;
    });

    expect(useEggTowerStore.getState().game).toBe(committed);
    expect(ref.current).toBe(advanced);
  });

  it('handles keyboard cheat flows and announcements', async () => {
    render(<GameHarness />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());
    for (const key of 'motherload') {
      fireEvent.keyDown(gameFrame(), { key });
    }
    await waitFor(() =>
      expect(screen.getByTestId('egg-tower-coins')).toHaveTextContent('$50.1K'),
    );
    expect(latestStateRef?.current.coins).toBe(50_050);
    expect(useEggTowerStore.getState().game.coins).toBe(50_050);
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatMotherload',
    );
    cleanup();
    useEggTowerStore.setState({
      game: createInitialState(),
      hasHydrated: true,
    });
    useClockControls.setState({
      phase: 'running',
      pausedBeforeModal: false,
      pausedBeforeOverlay: false,
      speed: 1,
    });
    render(<GameHarness />);
    await waitFor(() =>
      expect(screen.queryByTestId('egg-tower-loading')).toBeNull(),
    );
    await waitFor(() => expect(latestStateRef).not.toBeNull());
    for (const key of 'toobigtofail') {
      fireEvent.keyDown(gameFrame(), { key });
    }
    await waitFor(() =>
      expect(latestStateRef?.current.cheats.cheated).toBe(true),
    );
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatToobigtofail',
    );
    expect(latestStateRef?.current.loans).toEqual([]);
    expect(useEggTowerStore.getState().game.cheats.cheated).toBe(true);
    cleanup();
    useEggTowerStore.setState({
      game: createInitialState(),
      hasHydrated: true,
    });
    useClockControls.setState({
      phase: 'running',
      pausedBeforeModal: false,
      pausedBeforeOverlay: false,
      speed: 1,
    });
    render(<GameHarness />);
    await waitFor(() =>
      expect(screen.queryByTestId('egg-tower-loading')).toBeNull(),
    );
    await waitFor(() => expect(latestStateRef).not.toBeNull());
    for (const key of 'WHATWEDOINTHESHADOWS') {
      fireEvent.keyDown(gameFrame(), { key: key.toLowerCase() });
    }
    await waitFor(() =>
      expect(latestStateRef?.current.cheats.timeOverride).toBe('midnight'),
    );
    expect(latestStateRef?.current.cheats.cheated).toBe(true);
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatMidnightOn',
    );
    for (const key of 'ITSHIGHNOON') {
      fireEvent.keyDown(gameFrame(), { key: key.toLowerCase() });
    }
    await waitFor(() =>
      expect(latestStateRef?.current.cheats.timeOverride).toBe('noon'),
    );
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatNoonOn',
    );
    for (const key of 'ITSHIGHNOON') {
      fireEvent.keyDown(gameFrame(), { key: key.toLowerCase() });
    }
    await waitFor(() =>
      expect(latestStateRef?.current.cheats.timeOverride).toBeNull(),
    );
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatNoonOff',
    );
    cleanup();
    useEggTowerStore.setState({
      game: createInitialState(),
      hasHydrated: true,
    });
    useClockControls.setState({
      phase: 'running',
      pausedBeforeModal: false,
      pausedBeforeOverlay: false,
      speed: 1,
    });
    render(<GameHarness />);
    await waitFor(() =>
      expect(screen.queryByTestId('egg-tower-loading')).toBeNull(),
    );
    await waitFor(() => expect(latestStateRef).not.toBeNull());
    for (const key of 'redpill') fireEvent.keyDown(gameFrame(), { key });
    await waitFor(() =>
      expect(latestStateRef?.current.cheats.debugPaths).toBe(true),
    );
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatRedpillOn',
    );
    for (const key of 'redpill') fireEvent.keyDown(gameFrame(), { key });
    await waitFor(() =>
      expect(latestStateRef?.current.cheats.debugPaths).toBe(false),
    );
    expect(screen.getByTestId('egg-tower-announcement')).toHaveTextContent(
      'announcements.cheatRedpillOff',
    );
    expect(latestStateRef?.current.cheats.cheated).toBe(true);
  });

  it('ignores the cheat while typing in a form field', async () => {
    render(<GameHarness />);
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
    render(<GameHarness />);
    await waitFor(() => expect(latestOnPick).not.toBeNull());

    act(() => {
      latestOnPick?.({ x: 3, z: 2 });
    });

    expect(latestStateRef?.current.worker.target).toEqual({ x: 3, z: 2 });

    fireEvent.keyDown(gameFrame(), { key: 'w' });
    expect(latestStateRef?.current.worker.target).toBeNull();
    fireEvent.keyUp(gameFrame(), { key: 'w' });
  });

  it('returns focus to the game when the reset dialog closes', async () => {
    render(<GameHarness />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());
    fireEvent.click(screen.getByTestId('egg-tower-settings-toggle'));
    fireEvent.click(screen.getByTestId('egg-tower-settings-restart'));
    expect(screen.getByTestId('egg-tower-reset-dialog')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(gameFrame().contains(document.activeElement)).toBe(true);
  });

  it('keeps the game manually paused after cancelling the reset dialog', () => {
    render(<GameHarness />);
    fireEvent.click(screen.getByTestId('egg-tower-pause-toggle'));
    expect(screen.getByTestId('egg-tower-pause-toggle')).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    fireEvent.click(screen.getByTestId('egg-tower-settings-toggle'));
    fireEvent.click(screen.getByTestId('egg-tower-settings-restart'));
    fireEvent.click(screen.getByTestId('egg-tower-reset-cancel'));

    expect(screen.getByTestId('egg-tower-pause-toggle')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('opens the full-frame purchase tree, pauses the clock and restores pause intent on close', () => {
    render(<GameHarness />);

    fireEvent.click(screen.getByTestId('egg-tower-overlay-tree'));
    expect(screen.getByTestId('egg-tower-purchase-tree')).toBeInTheDocument();
    expect(useClockControls.getState().phase).toBe('overlay-paused');
    // The side drawer stays closed while the full overlay is up.
    expect(screen.queryByTestId('egg-tower-overlay-panel')).toBeNull();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('egg-tower-purchase-tree')).toBeNull();
    expect(useClockControls.getState().phase).toBe('running');
  });

  it('keeps a manual pause after the purchase tree closes', () => {
    render(<GameHarness />);
    act(() => {
      useClockControls.getState().setPaused(true);
    });
    fireEvent.click(screen.getByTestId('egg-tower-overlay-tree'));
    expect(useClockControls.getState().phase).toBe('overlay-paused');

    fireEvent.click(screen.getByTestId('egg-tower-purchase-tree-close'));
    expect(useClockControls.getState().phase).toBe('paused');
  });

  it('closes an active side panel when opening the reset dialog', () => {
    render(<GameHarness />);

    fireEvent.click(screen.getByTestId('egg-tower-overlay-staff'));
    expect(screen.getByTestId('egg-tower-overlay-panel')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('egg-tower-settings-toggle'));
    fireEvent.click(screen.getByTestId('egg-tower-settings-restart'));
    expect(screen.getByTestId('egg-tower-reset-dialog')).toBeInTheDocument();
    expect(screen.queryByTestId('egg-tower-overlay-panel')).toBeNull();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.queryByTestId('egg-tower-reset-dialog'),
    ).not.toBeInTheDocument();
  });

  it('ignores gameplay keys dispatched outside the game frame', async () => {
    render(<GameHarness />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());
    for (const key of 'motherload') {
      fireEvent.keyDown(window, { key });
    }

    expect(latestStateRef?.current.coins).toBe(50);
  });

  it('ignores movement keys while a drawer is open', async () => {
    render(<GameHarness />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());
    const workerBefore = latestStateRef?.current.worker;
    fireEvent.click(screen.getByTestId('egg-tower-overlay-staff'));

    fireEvent.keyDown(gameFrame(), { key: 'w' });

    expect(latestStateRef?.current.worker).toEqual(workerBefore);
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.keyUp(gameFrame(), { key: 'w' });
  });

  it('returns focus to the game when a side panel closes', async () => {
    render(<GameHarness />);
    await waitFor(() => expect(latestStateRef).not.toBeNull());

    fireEvent.click(screen.getByTestId('egg-tower-overlay-staff'));
    const closeButton = screen.getByTestId('egg-tower-overlay-close');
    closeButton.focus();
    expect(document.activeElement).toBe(closeButton);

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(gameFrame().contains(document.activeElement)).toBe(true);
  });

  it('emits achievement progress for sold eggs but not after cheating', async () => {
    render(<GameHarness />);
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
      expect(mockOnAchievement).toHaveBeenCalledWith({
        kind: 'eggs-sold',
        amount: 5,
      }),
    );

    mockOnAchievement.mockReset();
    mockOnEnableSoundChange.mockReset();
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
    expect(mockOnAchievement).not.toHaveBeenCalled();
  });

  it('resets the farm through the store with a fresh island seed', async () => {
    {
      const baseState = createInitialState(0x1111);
      setStoreGame({ ...baseState, islandSeed: 0x1111 });
      const resetGame = useEggTowerStore.getState().resetGame;
      resetGame(0x2222);
      expect(useEggTowerStore.getState().game.islandSeed).toBe(0x2222);
      expect(useEggTowerStore.getState().game.coins).toBe(50);
    }
    cleanup();
    setStoreGame({ coins: 50 });
    render(<GameHarness />);
    await waitFor(() =>
      expect(screen.queryByTestId('egg-tower-loading')).toBeNull(),
    );
    await waitFor(() => expect(latestStateRef).not.toBeNull());
    fireEvent.click(screen.getByTestId('egg-tower-settings-toggle'));
    fireEvent.click(screen.getByTestId('egg-tower-settings-restart'));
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
    mockOnAchievement.mockReset();
    mockOnEnableSoundChange.mockReset();
    useEggTowerStore.setState({
      game: createInitialState(),
      hasHydrated: true,
    });
    useClockControls.setState({
      phase: 'running',
      pausedBeforeModal: false,
      pausedBeforeOverlay: false,
      speed: 1,
    });
    window.localStorage.clear();
    latestStateRef = null;
    latestOnPick = null;
  });

  it('opens the sound panel with Music and SFX volume sliders at default levels', () => {
    render(<GameHarness />);

    fireEvent.click(screen.getByTestId('egg-tower-settings-toggle'));
    fireEvent.click(screen.getByTestId('egg-tower-settings-audio'));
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
    mockOnAchievement.mockReset();
    mockOnEnableSoundChange.mockReset();
    useEggTowerStore.setState({
      game: createInitialState(),
      hasHydrated: true,
    });
    useClockControls.setState({
      phase: 'running',
      pausedBeforeModal: false,
      pausedBeforeOverlay: false,
      speed: 1,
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
    render(<GameHarness />);

    expect(screen.queryByTestId('egg-tower-overlay-tower')).toBeNull();
    expect(screen.queryByTestId('egg-tower-overlay-coops')).toBeNull();
    expect(screen.queryByTestId('egg-tower-overlay-upgrades')).toBeNull();

    fireEvent.click(screen.getByTestId('egg-tower-overlay-tree'));
    expect(
      screen.getByTestId('egg-tower-tree-node-data-center'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('egg-tower-purchase-tree-close'));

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

  it('reloads the canvas from the dev fallback screen without resetting the farm', async () => {
    render(<GameHarness isDevelopment />);
    await waitFor(() =>
      expect(screen.queryByTestId('egg-tower-loading')).toBeNull(),
    );
    const saved: GameState = {
      ...initialState,
      coins: 321,
    };
    act(() => {
      useEggTowerStore.setState({ game: saved });
    });
    act(() => latestOnFallback?.());

    expect(screen.getByTestId('egg-tower-fallback')).toBeInTheDocument();
    const reload = screen.getByTestId('egg-tower-fallback-reload');
    fireEvent.click(reload);

    expect(screen.queryByTestId('egg-tower-fallback')).toBeNull();
    expect(screen.getByTestId('egg-tower-canvas')).toBeInTheDocument();
    expect(latestStateRef?.current.coins).toBe(321);
  });

  it('enables the F3 debug menu only when the host flags development', async () => {
    const { rerender } = render(<GameHarness />);
    await waitFor(() =>
      expect(screen.queryByTestId('egg-tower-loading')).toBeNull(),
    );

    fireEvent.keyDown(gameFrame(), { key: 'F3' });
    expect(screen.queryByTestId('egg-tower-debug-menu')).toBeNull();

    rerender(<GameHarness isDevelopment />);
    fireEvent.keyDown(gameFrame(), { key: 'F3' });
    expect(screen.getByTestId('egg-tower-debug-menu')).toBeInTheDocument();
  });

  it('hides the fallback reload button unless the host flags development', async () => {
    render(<GameHarness />);
    await waitFor(() =>
      expect(screen.queryByTestId('egg-tower-loading')).toBeNull(),
    );
    act(() => latestOnFallback?.());

    expect(screen.getByTestId('egg-tower-fallback')).toBeInTheDocument();
    expect(screen.queryByTestId('egg-tower-fallback-reload')).toBeNull();
  });
});
