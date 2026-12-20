import {
  COOP_PLOT_HALF_DEPTH,
  type GameState,
  getPurchaseStations,
  hasActiveLoan,
  LOAN_OFFERS,
  type PurchaseStation,
  stepSimulation,
  takeLoan,
} from '../game';
import { MAX_STEP_SECONDS } from './config';
import { createInitialState } from './create-state';
import { IDLE_INPUT } from './test-helpers';

const DT = MAX_STEP_SECONDS;
const STAND_FRONT = { x: -3.4, z: 4.0 };
const KITCHEN_FRONT = { x: -6.05, z: -2.35 };

const PRIORITY = [
  'coop-0-hen',
  'coop-0-storage',
  'coop-0-quota',
  'coop-0-hen',
  'upgrade-worker',
  'upgrade-market',
  'automation-autoCollector',
  'plot-1',
  'upgrade-kitchen',
  'coop-1-hen',
  'coop-1-storage',
  'coop-1-quota',
  'automation-autoCook',
  'plot-2',
  'upgrade-queue',
  'automation-marketRunner',
  'coop-2-hen',
];

function place(state: GameState, x: number, z: number): GameState {
  return {
    ...state,
    worker: { ...state.worker, x, z, isMoving: false, target: null },
  };
}

function chooseStation(state: GameState): PurchaseStation | null {
  const stations = getPurchaseStations(state).filter(
    (station) => !station.locked,
  );
  for (const id of PRIORITY) {
    const station = stations.find((entry) => entry.id === id);
    if (station && state.coins >= station.cost) {
      return station;
    }
  }
  return null;
}

function stepScripted(input: GameState): GameState {
  // Borrow the medium loan as soon as the run starts so the scripted player
  // has working capital; loans are optional for human players.
  const state =
    input.loans.length === 0 && input.coins === 50
      ? takeLoan(input, 'medium')
      : input;
  const station = chooseStation(state);
  if (station) {
    return stepSimulation(place(state, station.x, station.z), IDLE_INPUT, DT);
  }
  const coop = state.coops.find((entry) => entry.unlocked && entry.eggs > 0);
  const carried =
    state.worker.carriedRaw +
    state.worker.carriedCooked +
    state.worker.carriedRotten;
  const hasKitchenRoom = state.kitchen.raw < 8;

  if (state.worker.carriedRaw > 0 && hasKitchenRoom) {
    return stepSimulation(
      place(state, KITCHEN_FRONT.x, KITCHEN_FRONT.z),
      IDLE_INPUT,
      DT,
    );
  }
  if (state.worker.carriedCooked > 0 || state.kitchen.cooked > 0) {
    return stepSimulation(
      place(state, KITCHEN_FRONT.x, KITCHEN_FRONT.z),
      IDLE_INPUT,
      DT,
    );
  }
  if (state.worker.carriedRaw > 0) {
    return stepSimulation(
      place(state, STAND_FRONT.x, STAND_FRONT.z),
      IDLE_INPUT,
      DT,
    );
  }
  if (coop && carried < 8) {
    return stepSimulation(
      place(state, coop.x, coop.z + COOP_PLOT_HALF_DEPTH + 0.5),
      IDLE_INPUT,
      DT,
    );
  }
  return stepSimulation(
    place(state, STAND_FRONT.x, STAND_FRONT.z),
    IDLE_INPUT,
    DT,
  );
}

function runScripted(minutes: number): {
  payoffAt: number | null;
  state: GameState;
} {
  const fresh = createInitialState();
  let state: GameState = {
    ...fresh,
    buildings: {
      ...fresh.buildings,
      barnBuilt: true,
      silo: { ...fresh.buildings.silo, built: true, corn: 9999 },
    },
  };
  let payoffAt: number | null = null;
  const steps = Math.ceil((minutes * 60) / DT);
  for (let step = 0; step < steps; step += 1) {
    state = stepScripted(state);
    if (!hasActiveLoan(state) && state.loans.length > 0 && payoffAt === null) {
      payoffAt = state.elapsed;
    }
  }
  return { payoffAt, state };
}

describe('egg tower pacing', () => {
  it('repays a borrowed medium loan inside the 15-minute target window', () => {
    const { payoffAt, state } = runScripted(20);
    expect(LOAN_OFFERS.medium.principal).toBe(3000);
    expect(payoffAt).not.toBeNull();
    expect(payoffAt ?? Infinity).toBeLessThanOrEqual(15 * 60);
    expect(state.gameOver).toBe(false);
  });

  it('starts a farm without a forced loan', () => {
    const fresh = createInitialState();
    expect(fresh.loans).toEqual([]);
    expect(fresh.coins).toBe(50);
    expect(fresh.buildings.barnBuilt).toBe(false);
  });
});
