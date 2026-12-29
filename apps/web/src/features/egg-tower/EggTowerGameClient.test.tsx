/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import type {
  EggTowerAchievementEvent,
  EggTowerGameProps,
} from '@maw/egg-tower';
import { act, render } from '@testing-library/react';
import { env } from '@/config/env';
import { useUserPreferencesStore } from '@/stores';
import { EggTowerGameClient } from './EggTowerGameClient';

let latestProps: EggTowerGameProps | null = null;

jest.mock('@maw/egg-tower', () => ({
  EggTowerGame: (props: EggTowerGameProps) => {
    latestProps = props;
    return <div data-testid="egg-tower-game-stub" />;
  },
}));

jest.mock('next/dynamic', () => () => {
  const React = require('react');
  return function MockScene() {
    return React.createElement('canvas', { 'data-testid': 'egg-tower-canvas' });
  };
});

const mockEmit = jest.fn();
jest.mock('@/platform/events/event-bus', () => ({
  emit: (...args: unknown[]) => mockEmit(...args),
}));

describe('EggTowerGameClient', () => {
  beforeEach(() => {
    mockEmit.mockReset();
    latestProps = null;
    useUserPreferencesStore.setState({ enableSound: true });
  });

  it('mounts the game inside the games telemetry section', () => {
    const { getByTestId } = render(<EggTowerGameClient />);

    expect(getByTestId('egg-tower-game-stub')).toBeInTheDocument();
    expect(
      getByTestId('egg-tower-game-stub').closest('[data-track-section]'),
    ).toHaveAttribute('data-track-section', 'games:egg-tower');
  });

  it('registers and releases the high-priority runtime resource while mounted', () => {
    const { unmount } = render(<EggTowerGameClient />);

    expect(mockEmit).toHaveBeenCalledWith('runtime:resource-active', {
      name: 'egg-tower',
      allocationPriority: 'high',
    });

    unmount();

    expect(mockEmit).toHaveBeenCalledWith('runtime:resource-inactive', {
      name: 'egg-tower',
      allocationPriority: 'high',
    });
  });

  it('forwards achievement events to the app event bus', () => {
    render(<EggTowerGameClient />);
    const event: EggTowerAchievementEvent = { kind: 'loan-paid' };

    act(() => {
      latestProps?.onAchievement?.(event);
    });

    expect(mockEmit).toHaveBeenCalledWith('egg-tower:achievement', event);
  });

  it('bridges the sound preference and scene component to the game', () => {
    render(<EggTowerGameClient />);

    expect(latestProps?.enableSound).toBe(true);
    expect(latestProps?.sceneComponent).toEqual(expect.any(Function));
    expect(latestProps?.isDevelopment).toBe(env.isDevelopment);

    act(() => {
      latestProps?.onEnableSoundChange(false);
    });

    expect(useUserPreferencesStore.getState().enableSound).toBe(false);
  });
});
