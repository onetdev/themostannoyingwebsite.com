import { WEASEL_FIRST_INTERVAL } from '../config';
import { withChickenArea } from '../test-helpers';
import type { GameState } from '../types';
import { createInitialState } from './create-state';
import { DAY_NIGHT_CYCLE_SECONDS, NIGHT_START_PHASE } from './day-cycle';
import { updateWeasels } from './weasels';

const NIGHT_ELAPSED = DAY_NIGHT_CYCLE_SECONDS * NIGHT_START_PHASE;
const DAY_ELAPSED = 1;

function nightState(overrides: Partial<GameState> = {}): GameState {
  const state = withChickenArea(createInitialState());
  return {
    ...state,
    elapsed: NIGHT_ELAPSED,
    nextWeaselTimer: 0,
    ...overrides,
  };
}

describe('updateWeasels', () => {
  it('does not spawn weasels during the day', () => {
    const state = createInitialState();
    state.elapsed = DAY_ELAPSED;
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

  it('respects the active weasel cap', () => {
    const state = nightState();
    const coop = state.coops[0];
    if (!coop) {
      throw new Error('missing coop');
    }
    state.weasels = Array.from({ length: 2 }, (_, index) => ({
      id: index + 1,
      x: coop.x,
      z: coop.z,
      facing: 0,
      phase: 'digging' as const,
      targetCoop: 0,
      phaseTimer: 0,
      targetHen: 0,
      ate: false,
    }));
    state.nextWeaselTimer = 0;
    updateWeasels(state, 0.1, []);
    expect(state.weasels).toHaveLength(2);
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
    state.elapsed = DAY_ELAPSED;
    updateWeasels(state, 0.1, []);
    const weasel = state.weasels[0];
    if (weasel) {
      expect(weasel.phase).toBe('retreating');
      expect(weasel.ate).toBe(false);
    }
    expect(state.coops[0]?.hens).toBe(hens);
  });

  it('keeps the first raid timer bounded while it is day', () => {
    const state = createInitialState();
    state.elapsed = DAY_ELAPSED;
    state.nextWeaselTimer = WEASEL_FIRST_INTERVAL;
    updateWeasels(state, 1, []);
    expect(state.nextWeaselTimer).toBe(0.5);
  });
});
