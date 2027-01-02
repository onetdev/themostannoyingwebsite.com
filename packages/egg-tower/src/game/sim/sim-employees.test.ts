import { simulationConfig } from '#/config';
import { planDirtPath } from '#/game/layout/path-network';
import {
  getBarnSiloPoint,
  getCoopFrontPoint,
  getDairyGatePoint,
  getTrashPoint,
} from '#/game/layout/positions';
import { stepMany, withBarn } from '#/game/test-helpers';
import type { GameState, Vec2 } from '#/game/types';
import {
  approachPoint,
  dropStalledRoute,
  employeeSpeed,
  hasReached,
  isHeadingTo,
  moveAlongPath,
  setDestination,
} from './employees/movement';
import { createEmployees } from './employees/state';
import {
  fireEmployee,
  isEmployeeActive,
  updateEmployees,
} from './sim-employees';
import { createInitialState } from './simulation';

const WALK_SPEED = 4;
const WALK_STEP = 0.2;

function walkRoute(
  employee: ReturnType<typeof createEmployees>['autoCollector'],
): void {
  for (let step = 0; step < 400 && employee.path.length > 0; step += 1) {
    moveAlongPath(employee, WALK_SPEED, WALK_STEP);
  }
}

function withEmployeeAt(
  state: GameState,
  id: keyof GameState['employees'],
  x: number,
  z: number,
): GameState {
  return {
    ...state,
    employees: {
      ...state.employees,
      [id]: {
        ...state.employees[id],
        x,
        z,
        goal: 'idle',
        path: [],
        destination: null,
        timer: 0,
      },
    },
  };
}

describe('employee arrival semantics', () => {
  it('treats a finished route to an off-dirt service point as reached', () => {
    const state = createInitialState();
    const employee = createEmployees().autoCollector;
    const trash = getTrashPoint();

    setDestination(employee, trash, state);
    expect(employee.destination).toEqual(trash);
    expect(isHeadingTo(employee, trash)).toBe(true);

    walkRoute(employee);

    expect(employee.path).toEqual([]);
    // The dirt route snaps short of the trash bin, so the employee never
    // stands exactly on it. A finished route must still count as arrival.
    expect(
      Math.hypot(employee.x - trash.x, employee.z - trash.z),
    ).toBeGreaterThan(0.05);
    expect(hasReached(employee, trash)).toBe(true);
  });

  it('keeps serving the coop front even though it sits beside the dirt', () => {
    const state = createInitialState();
    const employee = createEmployees().autoCollector;
    const front = getCoopFrontPoint(state.coops[0] ?? { x: 0, z: 0 });

    const route = planDirtPath({ x: employee.x, z: employee.z }, front);
    expect(route.length).toBeGreaterThan(0);
    // Every planned waypoint is on a dirt cell; the target itself is not.
    setDestination(employee, front, state);
    walkRoute(employee);
    expect(hasReached(employee, front)).toBe(true);
  });

  it('does not report arrival for a target it merely planned but never reached', () => {
    const state = createInitialState();
    const employee = createEmployees().autoCollector;
    const trash = getTrashPoint();
    setDestination(employee, trash, state);
    expect(employee.path.length).toBeGreaterThan(0);
    expect(hasReached(employee, trash)).toBe(false);
  });
});

describe('feeder and cat routing', () => {
  it('routes the caretaker to the animal gates instead of the dirt-only crew homes', () => {
    const state = createInitialState();
    const feeder = createEmployees().feeder;
    const chickenGate = getCoopFrontPoint(state.coops[0] ?? { x: 0, z: 0 });
    const cattleGate = getDairyGatePoint();
    const silo = getBarnSiloPoint();

    // Caretaker starts at the silo.
    expect(Math.hypot(feeder.x - silo.x, feeder.z - silo.z)).toBeLessThan(0.5);

    setDestination(feeder, chickenGate, state);
    expect(feeder.path.length).toBeGreaterThan(0);
    walkRoute(feeder);
    expect(hasReached(feeder, chickenGate)).toBe(true);

    setDestination(feeder, cattleGate, state);
    expect(feeder.path.length).toBeGreaterThan(0);
    walkRoute(feeder);
    expect(hasReached(feeder, cattleGate)).toBe(true);
  });

  it('lets the cat route over grass while the crew stays on dirt', () => {
    const state = createInitialState();
    const employees = createEmployees();
    // Open grass north of the paths; the crew can only snap to the dirt grid.
    const grassGoal = { x: 10.5, z: -2.5 };

    setDestination(employees.autoCollector, grassGoal, state);
    walkRoute(employees.autoCollector);
    expect(
      Math.hypot(
        employees.autoCollector.x - grassGoal.x,
        employees.autoCollector.z - grassGoal.z,
      ),
    ).toBeGreaterThan(1);

    // The cat plans over the walkable farm grid and lands on the target.
    setDestination(employees.cat, grassGoal, state);
    expect(employees.cat.path.length).toBeGreaterThan(0);
    walkRoute(employees.cat);
    expect(
      Math.hypot(employees.cat.x - grassGoal.x, employees.cat.z - grassGoal.z),
    ).toBeLessThan(0.5);
  });
});

describe('employee activation', () => {
  it('gates the harvester on the upgrade track instead of a hire flag alone', () => {
    const base = createInitialState();
    const hired: GameState = {
      ...base,
      automation: { ...base.automation, harvester: true },
    };
    expect(isEmployeeActive(hired, 'harvester')).toBe(false);
    const owned: GameState = {
      ...hired,
      purchases: { ...hired.purchases, harvester: 2 },
    };
    expect(isEmployeeActive(owned, 'harvester')).toBe(true);
    // The machine is owned purely by its upgrade track; the legacy automation
    // flag is ignored so a stray save cannot run it for free.
    expect(
      isEmployeeActive(
        { ...owned, automation: { ...owned.automation, harvester: false } },
        'harvester',
      ),
    ).toBe(true);
  });

  it('treats feeder and cat as ordinary hires', () => {
    const base = createInitialState();
    const hired: GameState = {
      ...base,
      automation: { ...base.automation, feeder: true, cat: true },
    };
    expect(isEmployeeActive(hired, 'feeder')).toBe(true);
    expect(isEmployeeActive(hired, 'cat')).toBe(true);
    expect(isEmployeeActive(base, 'feeder')).toBe(false);
    expect(isEmployeeActive(base, 'cat')).toBe(false);
  });

  it('keeps the fixed crew capacity and speed regardless of upgrades', () => {
    const base = createInitialState();
    const upgraded: GameState = {
      ...base,
      purchases: {
        ...createInitialState().purchases,
        kitchen: 3,
        'cold-cellar': 3,
        'chicken-area': 3,
        silo: 3,
        harvester: 1,
        trash: 3,
      },
    };
    expect(employeeSpeed(base)).toBe(3.4);
    expect(employeeSpeed(upgraded)).toBe(3.4);
    // The harvester machine is the only role with a speed multiplier.
    expect(employeeSpeed(upgraded, 'harvester')).toBeCloseTo(3.4 * 1.15, 5);
  });
});

describe('dismissing decor roles', () => {
  it('resets the cat at its home pad without touching stock', () => {
    const state = createInitialState();
    const ready = withEmployeeAt(state, 'cat', 2.5, -1.5);
    const hired: GameState = {
      ...ready,
      automation: { ...ready.automation, cat: true },
    };
    const fired = fireEmployee(hired, 'cat');
    expect(fired.automation.cat).toBe(false);
    expect(fired.employees.cat.x).toBe(state.employees.cat.x);
    expect(fired.employees.cat.z).toBe(state.employees.cat.z);
    expect(fired.buildings.silo.wheat).toBe(hired.buildings.silo.wheat);
    expect(fired.stats.eggsTrashed).toBe(0);
    expect(fired.stats.goodsTrashed).toBe(0);
  });
});

describe('route recovery', () => {
  it('puts an unreachable target on a retry cooldown instead of planning every call', () => {
    const state = createInitialState();
    const employee = createEmployees().autoCollector;
    const unreachable: Vec2 = { x: 999, z: 999 };

    expect(setDestination(employee, unreachable, state)).toBe(false);
    expect(employee.path).toEqual([]);
    expect(employee.destination).toBeNull();
    expect(employee.routeRetryTimer).toBe(
      simulationConfig.employees.routeRetrySeconds,
    );

    // While cooling down, even a reachable target is left unplanned.
    expect(setDestination(employee, getTrashPoint(), state)).toBe(false);
    expect(employee.routeRetryTimer).toBe(
      simulationConfig.employees.routeRetrySeconds,
    );

    // A successful plan clears the cooldown and resets the watchdog anchor.
    employee.routeRetryTimer = 0;
    expect(setDestination(employee, getTrashPoint(), state)).toBe(true);
    expect(employee.path.length).toBeGreaterThan(0);
    expect(employee.routeRetryTimer).toBe(0);
    expect(employee.stuckTimer).toBe(0);
  });

  it('reports blocked from approachPoint while the retry cooldown runs', () => {
    const state = createInitialState();
    const employee = createEmployees().autoCollector;
    employee.routeRetryTimer = simulationConfig.employees.routeRetrySeconds;

    const result = approachPoint(state, employee, getTrashPoint(), 0.1);

    expect(result).toBe('blocked');
    expect(employee.path).toEqual([]);
  });

  it('drops a route that makes no progress after the watchdog window', () => {
    const state = createInitialState();
    const employee = createEmployees().autoCollector;
    setDestination(employee, getTrashPoint(), state);
    expect(employee.path.length).toBeGreaterThan(0);
    // Pin the employee in place: the watchdog drops a route after
    // `stuckSeconds` without movement progress.
    employee.x = 0;
    employee.z = 0;
    const steps = Math.ceil(simulationConfig.employees.stuckSeconds / 0.1 + 1);
    for (let index = 0; index < steps && employee.path.length > 0; index += 1) {
      dropStalledRoute(employee, 0.1);
    }

    expect(employee.path).toEqual([]);
    expect(employee.destination).toBeNull();
    expect(employee.stuckTimer).toBe(0);
  });

  it('lets a collector give up an unreachable coop and idle instead of hanging', () => {
    const state = withBarn(createInitialState());
    const ready: GameState = {
      ...state,
      automation: { ...state.automation, autoCollector: true },
      coops: state.coops.map((coop) => ({
        ...coop,
        unlocked: true,
        eggs: 3,
        rotten: 0,
      })),
      employees: {
        ...state.employees,
        autoCollector: {
          ...state.employees.autoCollector,
          x: 999,
          z: 999,
        },
      },
    };

    const next = stepMany(ready, 3);
    const collector = next.employees.autoCollector;

    expect(collector.goal).toBe('idle');
    expect(collector.path).toEqual([]);
    expect(next.coops[0]?.eggs).toBe(3);
  });
});

describe('idle roaming', () => {
  function quietWithIdle(staff: Partial<GameState['automation']>): GameState {
    const base = withBarn(createInitialState());
    return {
      ...base,
      nextWeaselTimer: 9999,
      automation: { ...base.automation, ...staff },
      market: { ...base.market, customers: [], nextCustomerTimer: 9999 },
      coops: base.coops.map((coop) => ({
        ...coop,
        unlocked: coop.unlocked,
        eggs: 0,
        rotten: 0,
      })),
    };
  }

  function runEmployees(state: GameState, seconds: number): GameState {
    const next: GameState = {
      ...state,
      employees: Object.fromEntries(
        Object.entries(state.employees).map(([id, employee]) => [
          id,
          { ...employee, path: employee.path.map((point) => ({ ...point })) },
        ]),
      ) as GameState['employees'],
    };
    const steps = Math.ceil(seconds / 0.05);
    for (let index = 0; index < steps; index += 1) {
      updateEmployees(next, 0.05, []);
    }
    return next;
  }

  it('lets an idle cook slowly roam the walkable farm after its pause', () => {
    const state = quietWithIdle({ autoCook: true });
    const start = state.employees.autoCook;
    const next = runEmployees(state, 10);
    const cook = next.employees.autoCook;

    expect(cook.goal).toBe('idle');
    expect(cook.roaming).toBe(true);
    expect(Math.hypot(cook.x - start.x, cook.z - start.z)).toBeGreaterThan(0.5);
  });

  function runUntilWalking(state: GameState, maxSeconds: number): GameState {
    let current = state;
    for (let seconds = 0; seconds < maxSeconds; seconds += 0.05) {
      current = runEmployees(current, 0.05);
      if (current.employees.autoCook.wandering) {
        return current;
      }
    }
    return current;
  }

  it('does not cancel an active roam leg when the role keeps checking for work', () => {
    const state = quietWithIdle({ autoCook: true });
    const walking = runUntilWalking(state, 10);
    const cook = walking.employees.autoCook;
    expect(cook.wandering).toBe(true);
    expect(cook.path.length).toBeGreaterThan(0);

    // A role step that calls idle() again on the next tick must leave the
    // in-progress roam leg alone.
    const next = runEmployees(walking, 0.05);
    expect(next.employees.autoCook.wandering).toBe(true);
    expect(next.employees.autoCook.path.length).toBeGreaterThan(0);
    expect(next.employees.autoCook.destination).toEqual(cook.destination);
  });

  it('hands control back to work when a job appears mid-roam', () => {
    const state = quietWithIdle({ autoCook: true });
    const roaming = runUntilWalking(state, 10);
    expect(roaming.employees.autoCook.wandering).toBe(true);

    const withWork: GameState = {
      ...roaming,
      kitchen: { ...roaming.kitchen, raw: 2 },
    };
    const working = runEmployees(withWork, 0.05);
    const cook = working.employees.autoCook;

    // The cook only notices kitchen work on the next kitchen tick, so the
    // idle roam leg is cancelled by the work route as soon as it plans.
    expect(cook.wandering).toBe(false);
    expect(cook.goal).toBe('idle');
    const working2 = runEmployees(withWork, 0.2);
    expect(working2.employees.autoCook.destination).not.toEqual(
      roaming.employees.autoCook.destination,
    );
  });
});
