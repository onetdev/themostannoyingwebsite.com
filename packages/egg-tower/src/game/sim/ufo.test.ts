import { clockConfig, ufoConfig } from '#/config';
import { getCowSlotPosition } from '#/game/layout/positions';
import type { GameState, SimulationEvent } from '#/game/types';
import { createInitialState } from './create-state';
import { updateUfo } from './ufo';

const NIGHT_TIME = clockConfig.phases.dusk + 0.05;
const DAY_TIME = clockConfig.phases.noon;

function stateWithCows(cows: number, built = true): GameState {
  const state = createInitialState();
  return {
    ...state,
    timeOfDay: NIGHT_TIME,
    purchases: {
      ...state.purchases,
      'cattle-area': built ? 1 : 0,
    },
    buildings: {
      ...state.buildings,
      dairy: { ...state.buildings.dairy, cows },
    },
    nextUfoTimer: 0,
    ufoNightDay: state.day,
  };
}

function step(
  state: GameState,
  seconds: number,
  events: SimulationEvent[] = [],
  dt = 0.1,
): SimulationEvent[] {
  const steps = Math.ceil(seconds / dt);
  for (let index = 0; index < steps; index += 1) {
    updateUfo(state, seconds / steps, events);
  }
  return events;
}

describe('updateUfo', () => {
  it('does not spawn during the day', () => {
    const state = { ...stateWithCows(2), timeOfDay: DAY_TIME };
    updateUfo(state, 0.1, []);
    expect(state.ufo).toBeNull();
  });

  it('does not visit when the cattle area is missing or holds a single cow', () => {
    const unbuilt = stateWithCows(2, false);
    const single = stateWithCows(1);
    updateUfo(unbuilt, 0.1, []);
    updateUfo(single, 0.1, []);
    expect(unbuilt.ufo).toBeNull();
    expect(single.ufo).toBeNull();
  });

  it('visits at most once per night and re-arms on the next night', () => {
    const state = stateWithCows(3);
    updateUfo(state, 0.1, []);
    expect(state.ufo?.phase).toBe('arriving');
    const id = state.ufo?.id;
    step(state, 20);
    expect(state.ufo).toBeNull();
    // Still the same night: the visit never repeats.
    updateUfo(state, ufoConfig.delayMaxSeconds + 1, []);
    expect(state.ufo).toBeNull();

    // Dawn starts a new night later with a fresh timer.
    const nextNight: GameState = {
      ...state,
      day: state.day + 1,
      timeOfDay: DAY_TIME,
      nextUfoTimer: 0,
    };
    nextNight.timeOfDay = NIGHT_TIME;
    updateUfo(nextNight, 0.1, []);
    // The next night rolls its own delay, so it is not spawned instantly just
    // because the old timer was 0.
    expect(nextNight.ufo).toBeNull();
    expect(nextNight.nextUfoTimer).toBeGreaterThanOrEqual(
      ufoConfig.delayMinSeconds,
    );
    expect(nextNight.nextUfoTimer).toBeLessThanOrEqual(
      ufoConfig.delayMaxSeconds,
    );
    expect(nextNight.ufoNightDay).toBe(nextNight.day);
    step(nextNight, nextNight.nextUfoTimer + 0.05);
    expect(nextNight.ufo).not.toBeNull();
    expect(nextNight.ufo?.id).not.toBe(id);
  });

  it('flies in over the last cow, beams it up, removes it and leaves', () => {
    const state = stateWithCows(2);
    const events: SimulationEvent[] = [];
    updateUfo(state, 0.1, events);
    const ufo = state.ufo;
    expect(ufo?.phase).toBe('arriving');
    expect(ufo?.targetCow).toBe(1);
    expect(ufo?.x).toBeCloseTo(getCowSlotPosition(1).x);
    expect(ufo?.z).toBeCloseTo(getCowSlotPosition(1).z);

    step(state, ufoConfig.arriveSeconds + ufoConfig.beamSeconds + 0.2, events);
    expect(state.ufo?.phase).toBe('leaving');
    expect(state.buildings.dairy.cows).toBe(1);
    expect(state.stats.cowsLost).toBe(1);
    expect(events).toContainEqual({
      type: 'ufo-abducted',
      x: ufo?.x,
      z: ufo?.z,
      cowsLeft: 1,
    });

    step(state, ufoConfig.leaveSeconds + 0.2, events);
    expect(state.ufo).toBeNull();
  });

  it('never takes the last cow', () => {
    const state = stateWithCows(2);
    step(state, 0.1);
    // A sale/bought-cow-side change mid-flight: dropping to one cow skips the
    // abduction instead of removing the final animal.
    state.buildings.dairy.cows = 1;
    const events = step(
      state,
      ufoConfig.arriveSeconds + ufoConfig.beamSeconds + 0.2,
    );
    expect(state.buildings.dairy.cows).toBe(1);
    expect(state.stats.cowsLost).toBe(0);
    expect(events.some((event) => event.type === 'ufo-abducted')).toBe(false);
  });

  it('leaves the cow behind in god mode', () => {
    const state = stateWithCows(3);
    state.cheats = { ...state.cheats, godMode: true };
    step(state, 0.1);
    const events = step(
      state,
      ufoConfig.arriveSeconds + ufoConfig.beamSeconds + 0.2,
    );
    expect(state.buildings.dairy.cows).toBe(3);
    expect(state.stats.cowsLost).toBe(0);
    expect(events.some((event) => event.type === 'ufo-abducted')).toBe(false);
    expect(state.ufo?.phase).toBe('leaving');
  });

  it('aborts at dawn while still arriving but finishes a beam in progress', () => {
    const arriving = stateWithCows(2);
    updateUfo(arriving, 0.1, []);
    arriving.timeOfDay = DAY_TIME;
    updateUfo(arriving, 0.1, []);
    expect(arriving.ufo?.phase).toBe('leaving');
    expect(arriving.buildings.dairy.cows).toBe(2);
    expect(arriving.stats.cowsLost).toBe(0);

    const beaming = stateWithCows(2);
    updateUfo(beaming, 0.1, []);
    step(beaming, ufoConfig.arriveSeconds + 0.1);
    expect(beaming.ufo?.phase).toBe('beaming');
    beaming.timeOfDay = DAY_TIME;
    step(beaming, ufoConfig.beamSeconds + 0.2);
    expect(beaming.buildings.dairy.cows).toBe(1);
    expect(beaming.stats.cowsLost).toBe(1);
  });
});
