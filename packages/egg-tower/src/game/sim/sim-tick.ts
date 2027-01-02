import { advanceClock, isEvening, sleepToDawn } from '#/game/clock';
import { getDerivedStats } from '#/game/derived-stats';
import { updatePurchaseBanks } from '#/game/station-purchases';
import { createStatHistory, recordStatHistory } from '#/game/stats-history';
import type {
  CoopState,
  EmployeeId,
  EmployeeState,
  GameInput,
  GameState,
  SimulationEvent,
} from '#/game/types';
import { rollOverDay } from './day-rollover';
import { updateDog } from './dog';
import { updatePondFeeding } from './pond';
import { updateColdCellar } from './sim-cold-cellar';
import { dismissCustomerQueue, updateCustomers } from './sim-customers';
import { updateEmployees } from './sim-employees';
import { updateCoops, updateDairy, updateWheatField } from './sim-farm';
import { updateKitchen } from './sim-kitchen';
import { updateRottenEggs } from './sim-rot';
import { updateTruck } from './sim-truck';
import { moveWorker, updateWorkerInteractions } from './sim-worker';
import { updateTraffic } from './traffic';
import { updateUfo } from './ufo';
import { updateWeasels } from './weasels';

function coopsForState(coops: CoopState[]): CoopState[] {
  return coops.map((coop) => ({ ...coop }));
}

function employeesForState(
  employees: GameState['employees'],
): GameState['employees'] {
  const clone = (employee: EmployeeState): EmployeeState => ({
    ...employee,
    path: employee.path.map((point) => ({ ...point })),
  });
  const cloned = {} as Record<EmployeeId, EmployeeState>;
  for (const [id, employee] of Object.entries(employees) as [
    EmployeeId,
    EmployeeState,
  ][]) {
    cloned[id] = clone(employee);
  }
  return cloned;
}

/** Request-truck cooldown ticks down every frame, clamped at zero. */
export function advanceRequestTruckCooldown(
  state: GameState,
  dt: number,
): void {
  state.requestTruckCooldown = Math.max(0, state.requestTruckCooldown - dt);
}

/**
 * Sleep action (exposed for the UI; the pad station itself is bought by a
 * later lane). Free: available in the evening, advances the clock to the next
 * dawn (day rollover + wages) and dismisses the waiting customer queue.
 * Returns the same state untouched when it is not evening yet.
 */
export function sleepThroughNight(state: GameState): GameState {
  if (
    state.gameOver ||
    !isEvening(state.timeOfDay, state.cheats.timeOverride)
  ) {
    return state;
  }
  const slept = sleepToDawn(state.timeOfDay, state.cheats.timeOverride);
  if (slept.dawnsCrossed === 0) {
    return state;
  }
  const next: GameState = {
    ...state,
    timeOfDay: slept.timeOfDay,
    accounting: { ...state.accounting },
    market: {
      ...state.market,
      customers: state.market.customers.map((customer) => ({
        ...customer,
        order: customer.order.map((line) => ({ ...line })),
      })),
    },
  };
  rollOverDay(next, slept.dawnsCrossed);
  dismissCustomerQueue(next);
  return next;
}

export function advanceSimulation(
  state: GameState,
  input: GameInput,
  dt: number,
  events: SimulationEvent[] = [],
): GameState {
  const derived = getDerivedStats(state.purchases);
  const elapsed = state.gameOver ? state.elapsed : state.elapsed + dt;
  const clock = state.gameOver
    ? { timeOfDay: state.timeOfDay, dawnsCrossed: 0 }
    : advanceClock(state.timeOfDay, dt);
  const next: GameState = {
    ...state,
    elapsed,
    timeOfDay: clock.timeOfDay,
    automation: { ...state.automation },
    employees: employeesForState(state.employees),
    purchaseBanks: { ...state.purchaseBanks },
    pondFeed: { ...state.pondFeed },
    loans: state.loans.map((loan) => ({ ...loan })),
    explosions: state.explosions.map((explosion) => ({ ...explosion })),
    accounting: { ...state.accounting },
    purchases: { ...state.purchases },
    cheats: { ...state.cheats },
    coops: coopsForState(state.coops),
    lamps: [...state.lamps],
    weasels: state.weasels.map((weasel) => ({ ...weasel })),
    dog: {
      ...state.dog,
      destination: state.dog.destination ? { ...state.dog.destination } : null,
      path: state.dog.path.map((point) => ({ ...point })),
    },
    ufo: state.ufo ? { ...state.ufo } : null,
    kitchen: {
      ...state.kitchen,
    },
    buildings: {
      ...state.buildings,
      silo: { ...state.buildings.silo },
      dairy: { ...state.buildings.dairy },
      trash: { ...state.buildings.trash },
      wheatField: state.buildings.wheatField.map((clump) => ({ ...clump })),
    },
    market: {
      ...state.market,
      customers: state.market.customers.map((customer) => ({
        ...customer,
        order: customer.order.map((line) => ({ ...line })),
      })),
      stand: { ...state.market.stand },
    },
    worker: {
      ...state.worker,
      target: state.worker.target ? { ...state.worker.target } : null,
      path: state.worker.path.map((point) => ({ ...point })),
    },
    truck: { ...state.truck },
    traffic: {
      ...state.traffic,
      cars: state.traffic.cars.map((car) => ({ ...car })),
    },
    stats: { ...state.stats },
    statsHistory:
      state.statsHistory ?? createStatHistory(state.stats, state.elapsed),
  };

  if (next.gameOver) {
    return next;
  }

  moveWorker(next, input, dt, derived.moveSpeed);
  advanceRequestTruckCooldown(next, dt);
  updateCustomers(next, dt, derived);
  updateCoops(next, dt);
  updateWheatField(next, dt);
  updateDairy(next, dt);
  updateDog(next, dt);
  updateWeasels(next, dt, events);
  updateUfo(next, dt, events);
  updateTruck(next, dt, events);
  updateTraffic(next, dt);
  updateRottenEggs(next, dt);
  updateEmployees(next, dt, events);
  const { nearKitchen, nearCellar } = updateWorkerInteractions(
    next,
    dt,
    events,
  );
  updatePurchaseBanks(next, dt, events);
  updatePondFeeding(next, dt, events);
  updateKitchen(next, dt, nearKitchen);
  updateColdCellar(next, dt, nearCellar);
  rollOverDay(next, clock.dawnsCrossed, events);
  next.explosions = next.explosions.filter(
    (explosion) => next.elapsed - explosion.startedAt < 1,
  );
  next.statsHistory = recordStatHistory(
    next.statsHistory,
    next.elapsed,
    next.stats,
  );

  return next;
}
