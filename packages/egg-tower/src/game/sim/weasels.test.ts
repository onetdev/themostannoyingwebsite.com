import { clockConfig } from '#/config';
import { withChickenArea } from '#/game/test-helpers';
import type { GameState } from '#/game/types';
import { createInitialState } from './create-state';
import { updateWeasels } from './weasels';

const NIGHT_TIME = clockConfig.phases.dusk + 0.05;
const DAY_TIME = clockConfig.phases.noon;

function nightState(overrides: Partial<GameState> = {}, hens = 2): GameState {
  const state = withChickenArea(createInitialState(), hens);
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
    const before = state.nextWeaselId;
    updateWeasels(state, 0.1, []);
    expect(state.weasels).toHaveLength(1);
    expect(state.weasels[0]?.phase).toBe('digging');
    expect(state.nextWeaselId).toBe(before + 1);
  });

  it('does not target a coop that only has its protected last hen', () => {
    const state = nightState({}, 1);
    const before = state.nextWeaselId;
    updateWeasels(state, 0.1, []);
    expect(state.weasels).toHaveLength(0);
    expect(state.nextWeaselId).toBe(before);
  });

  it('steals a hen from a two-hen coop and leaves the protected last hen', () => {
    const state = nightState({}, 2);
    updateWeasels(state, 0.1, []);
    expect(state.weasels).toHaveLength(1);
    for (let step = 0; step < 30; step += 1) {
      updateWeasels(state, 0.1, []);
    }
    expect(state.coops[0]?.hens).toBe(1);
    expect(state.stats.chickensLost).toBe(1);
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

describe('dog deterrence', () => {
  it('keeps weasels off a coop the dog is standing near at night', () => {
    const state = nightState({}, 3);
    const coop = state.coops[0];
    if (!coop) throw new Error('missing coop');
    const withDog: GameState = {
      ...state,
      buildings: { ...state.buildings, dogHouseBuilt: true, dogBought: true },
      dog: { ...state.dog, x: coop.x, z: coop.z },
    };
    const before = withDog.nextWeaselId;
    updateWeasels(withDog, 0.1, []);
    expect(withDog.weasels).toHaveLength(0);
    expect(withDog.nextWeaselId).toBe(before);
  });

  it('does not deter weasels when the dog is far from the coop', () => {
    const state = nightState({}, 3);
    const withDog: GameState = {
      ...state,
      buildings: { ...state.buildings, dogHouseBuilt: true, dogBought: true },
      dog: { ...state.dog, x: 999, z: 999 },
    };
    updateWeasels(withDog, 0.1, []);
    expect(withDog.weasels).toHaveLength(1);
  });

  it('aborts an in-progress raid when the dog arrives near the coop', () => {
    const state = nightState({}, 3);
    const coop = state.coops[0];
    if (!coop) throw new Error('missing coop');
    const withRaid: GameState = {
      ...state,
      buildings: { ...state.buildings, dogHouseBuilt: true, dogBought: true },
      nextWeaselTimer: 9999,
      dog: { ...state.dog, x: 999, z: 999 },
      weasels: [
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
      ],
    };
    updateWeasels(withRaid, 0.1, []);
    expect(withRaid.weasels[0]?.phase).toBe('digging');

    // The dog walks up to the coop: the raid aborts without eating a hen.
    withRaid.dog = { ...withRaid.dog, x: coop.x, z: coop.z };
    const hensBefore = coop.hens;
    updateWeasels(withRaid, 0.1, []);
    expect(withRaid.weasels[0]?.phase).toBe('retreating');
    expect(withRaid.weasels[0]?.ate).toBe(false);
    expect(withRaid.coops[0]?.hens).toBe(hensBefore);
  });
});
