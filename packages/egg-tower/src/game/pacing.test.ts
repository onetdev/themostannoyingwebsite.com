import { clockConfig } from '#/config';
import { LOAN_OFFERS } from '#/game/loans';
import {
  type GameState,
  getPurchaseStations,
  hasActiveLoan,
  type PurchaseStation,
  stepSimulation,
  takeLoan,
} from '.';
import { createInitialState } from './sim/create-state';
import { IDLE_INPUT, place, withChickenArea } from './test-helpers';

const DT = clockConfig.maxStepSeconds;
const STAND_FRONT = { x: -4.5, z: 20.5 };
const KITCHEN_FRONT = { x: -7.5, z: 13.5 };

const PRIORITY = [
  'coop-0-hen',
  'coop-0-storage',
  'coop-0-quota',
  'coop-0-hen',
  'upgrade-worker',
  'upgrade-market',
  'automation-autoCollector',
  'upgrade-kitchen',
  'automation-autoCook',
  'automation-marketRunner',
];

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
    return stepSimulation(
      place(state, { x: station.x, z: station.z }),
      IDLE_INPUT,
      DT,
    );
  }
  const coop = state.coops.find((entry) => entry.unlocked && entry.eggs > 0);
  const carried =
    state.worker.carriedRaw +
    state.worker.carriedCooked +
    state.worker.carriedRotten;
  const hasKitchenRoom = state.kitchen.raw < 8;

  if (state.worker.carriedRaw > 0 && hasKitchenRoom) {
    return stepSimulation(
      place(state, { x: KITCHEN_FRONT.x, z: KITCHEN_FRONT.z }),
      IDLE_INPUT,
      DT,
    );
  }
  if (state.worker.carriedCooked > 0 || state.kitchen.cooked > 0) {
    return stepSimulation(
      place(state, { x: KITCHEN_FRONT.x, z: KITCHEN_FRONT.z }),
      IDLE_INPUT,
      DT,
    );
  }
  if (state.worker.carriedRaw > 0) {
    return stepSimulation(
      place(state, { x: STAND_FRONT.x, z: STAND_FRONT.z }),
      IDLE_INPUT,
      DT,
    );
  }
  if (coop && carried < 8) {
    return stepSimulation(
      place(state, { x: coop.x - 4.5, z: coop.z + 1.5 }),
      IDLE_INPUT,
      DT,
    );
  }
  return stepSimulation(
    place(state, { x: STAND_FRONT.x, z: STAND_FRONT.z }),
    IDLE_INPUT,
    DT,
  );
}

function runScripted(minutes: number): {
  payoffAt: number | null;
  state: GameState;
} {
  const fresh = withChickenArea(createInitialState());
  let state: GameState = {
    ...fresh,
    // Economy pacing scenario: keep nightly weasel raids out of the scripted
    // farm so the test measures the wheat -> egg -> sale loop, not raid luck.
    // `nextWeaselId: 2` marks the farm as past the fresh-save first-night
    // shortcut (which otherwise pulls the timer down to 0.5 s every daytime).
    nextWeaselTimer: 9999,
    nextWeaselId: 2,
    purchases: { ...fresh.purchases, barn: 1 },
    buildings: {
      ...fresh.buildings,
      silo: { ...fresh.buildings.silo, wheat: 9999 },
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
  it('keeps the scripted farm solvent and repaying its medium loan', () => {
    // v4 sets the fixed lay interval to 90 s, so the early farm earns much
    // slower than the old 3.2 s loop; this checks steady loan repayment and
    // solvency across a long debt window instead of a 15-minute payoff.
    const { payoffAt, state } = runScripted(20);
    expect(LOAN_OFFERS.medium.principal).toBe(3000);
    const loan = state.loans[0];
    expect(loan).toBeDefined();
    expect((loan?.paid ?? 0) > 0).toBe(true);
    expect(loan?.remaining ?? 3000).toBeLessThan(LOAN_OFFERS.medium.principal);
    expect(payoffAt === null || payoffAt <= 20 * 60).toBe(true);
    expect(state.gameOver).toBe(false);
  });

  it('starts a farm without a forced loan', () => {
    const fresh = createInitialState();
    expect(fresh.loans).toEqual([]);
    expect(fresh.coins).toBe(50);
    expect(fresh.purchases.barn).toBe(0);
  });
});
