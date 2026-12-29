import { clockConfig } from '#/config';
import { withChickenArea } from '#/game/test-helpers';
import type { GameState } from '#/game/types';
import { createInitialState } from './create-state';
import { updateWeasels } from './weasels';

const NIGHT_TIME = clockConfig.phases.dusk + 0.05;
const DAY_TIME = clockConfig.phases.noon;

function nightState(overrides: Partial<GameState> = {}): GameState {
  const state = withChickenArea(createInitialState());
  return {
    ...state,
    timeOfDay: NIGHT_TIME,
    nextWeaselTimer: 0,
    ...overrides,
  };
}

describe('updateWeasels', () => {
  it('does not spawn weasels during the day', () => {
    const state = createInitialState();
    state.timeOfDay = DAY_TIME;
    state.nextWeaselTimer = 0;
    updateWeasels(state, 1, []);
    expect(state.weasels).toHaveLength(0);
    expect(state.nextWeaselTimer).toBeLessThanOrEqual(0.5);
  });

  it('spawns a burrowing weasel at night when the timer elapses', () => {
    const state = nightState();
    const coop = state.coops[0];
    if (!coop) {
      throw new Error('missing coop');
    }
    state.coops[0] = { ...coop, hens: 3 };
    const before = state.nextWeaselId;
    updateWeasels(state, 0.1, []);
    expect(state.weasels).toHaveLength(1);
    expect(state.weasels[0]?.phase).toBe('digging');
    expect(state.nextWeaselId).toBe(before + 1);
  });

  it('does not target a coop where the protected hens cannot be eaten', () => {
    const state = nightState();
    const before = state.nextWeaselId;
    updateWeasels(state, 0.1, []);
    expect(state.weasels).toHaveLength(0);
    expect(state.nextWeaselId).toBe(before);
  });

  it('aborts a burrow raid at dawn so the hen is not eaten', () => {
    const state = nightState();
    const coop = state.coops[0];
    if (!coop) {
      throw new Error('missing coop');
    }
    const hens = coop.hens;
    state.weasels = [
      {
        id: 1,
        x: coop.x,
        z: coop.z,
        facing: 0,
        phase: 'digging',
        targetCoop: 0,
        phaseTimer: 0,
        targetHen: 0,
        ate: false,
      },
    ];
    state.timeOfDay = DAY_TIME;
    updateWeasels(state, 0.1, []);
    const weasel = state.weasels[0];
    if (weasel) {
      expect(weasel.phase).toBe('retreating');
      expect(weasel.ate).toBe(false);
    }
    expect(state.coops[0]?.hens).toBe(hens);
  });
});
