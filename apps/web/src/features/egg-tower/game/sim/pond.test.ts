import {
  FARM_LAYOUT,
  MAX_STEP_SECONDS,
  POND_FEED_COOLDOWN_SECONDS,
  POND_FEED_CRUMB_COUNT,
} from '../config';
import type { GameState, SimulationEvent } from '../types';
import { createInitialState } from './create-state';
import { stepSimulation } from './simulation';

const IDLE_INPUT = { move: { x: 0, z: 0 } };

function withPond(overrides: Partial<GameState['buildings']> = {}): GameState {
  const base = createInitialState();
  return {
    ...base,
    buildings: {
      ...base.buildings,
      pierBuilt: true,
      pondFish: true,
      ...overrides,
    },
    worker: {
      ...base.worker,
      x: FARM_LAYOUT.pondFeed.x,
      z: FARM_LAYOUT.pondFeed.z,
      carriedWheat: 2,
      isMoving: false,
      target: null,
      path: [],
    },
  };
}

function stepWithEvents(
  state: GameState,
  seconds: number,
): { state: GameState; events: SimulationEvent[] } {
  const events: SimulationEvent[] = [];
  let current = state;
  const steps = Math.max(1, Math.ceil(seconds / MAX_STEP_SECONDS));
  const dt = seconds / steps;
  for (let index = 0; index < steps; index += 1) {
    current = stepSimulation(current, IDLE_INPUT, dt, events);
  }
  return { state: current, events };
}

describe('pond feeding spot', () => {
  it('pays one carried wheat after dwelling and emits a pond-fed event', () => {
    const base = withPond();
    const { state, events } = stepWithEvents(base, 1.2);
    const fed = events.filter((event) => event.type === 'pond-fed');
    expect(fed).toHaveLength(1);
    expect(fed[0]).toEqual({
      type: 'pond-fed',
      x: FARM_LAYOUT.pondFeed.x,
      z: FARM_LAYOUT.pondFeed.z,
      count: POND_FEED_CRUMB_COUNT,
    });
    expect(state.worker.carriedWheat).toBe(1);
    expect(state.pondFeed.cooldown).toBeGreaterThan(0);
  });

  it('does not feed without carried wheat', () => {
    const base = withPond();
    const state: GameState = {
      ...base,
      worker: { ...base.worker, carriedWheat: 0 },
    };
    const result = stepWithEvents(state, 3);
    expect(
      result.events.filter((event) => event.type === 'pond-fed'),
    ).toHaveLength(0);
    expect(result.state.pondFeed.elapsed).toBe(0);
  });

  it('requires the pier and a stocked fish school', () => {
    for (const buildings of [
      { pierBuilt: false },
      { pondFish: false },
    ] as const) {
      const base = withPond(buildings);
      const result = stepWithEvents(base, 3);
      expect(
        result.events.filter((event) => event.type === 'pond-fed'),
      ).toHaveLength(0);
      expect(result.state.worker.carriedWheat).toBe(2);
    }
  });

  it('does not feed when the worker is away from the pier end', () => {
    const base = withPond();
    const away: GameState = {
      ...base,
      worker: { ...base.worker, x: base.worker.x - 4 },
    };
    const result = stepWithEvents(away, 2);
    expect(
      result.events.filter((event) => event.type === 'pond-fed'),
    ).toHaveLength(0);
    expect(result.state.worker.carriedWheat).toBe(2);
  });

  it('waits for the cooldown before the next feed', () => {
    const base = withPond();
    const first = stepWithEvents(base, 1.2);
    expect(
      first.events.filter((event) => event.type === 'pond-fed'),
    ).toHaveLength(1);
    // Still inside the cooldown: standing there must not spend more wheat.
    const duringCooldown = stepWithEvents(
      first.state,
      POND_FEED_COOLDOWN_SECONDS * 0.5,
    );
    expect(
      duringCooldown.events.filter((event) => event.type === 'pond-fed'),
    ).toHaveLength(0);
    expect(duringCooldown.state.worker.carriedWheat).toBe(1);
    // Cooldown plus dwell later the second wheat is spent too.
    const later = stepWithEvents(
      duringCooldown.state,
      POND_FEED_COOLDOWN_SECONDS + 1.2,
    );
    expect(
      later.events.filter((event) => event.type === 'pond-fed').length,
    ).toBeGreaterThanOrEqual(1);
    expect(later.state.worker.carriedWheat).toBe(0);
  });
});
