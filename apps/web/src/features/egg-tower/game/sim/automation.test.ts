import {
  BREAD_CAPACITY,
  DAIRY_PRODUCT_CAPACITY,
  FARM_BOUNDS,
  FULL_CREW_ORDER,
  getBarnSiloPoint,
  getCoopFrontPoint,
  getDairyGatePoint,
  getDerivedStats,
  getSiloCapacity,
  MAX_STEP_SECONDS,
  STATION_POINTS,
} from '../config';
import { getPayrollPerMinute } from '../economy';
import { getStandTotal } from '../economy/goods';
import { IDLE_INPUT, place, stepMany, withBarn } from '../test-helpers';
import type { GameState } from '../types';
import { fireEmployee, updateEmployees } from './sim-employees';
import { createInitialState, stepSimulation } from './simulation';

function quietState(state: GameState): GameState {
  return {
    ...state,
    nextWeaselTimer: 9999,
    market: {
      ...state.market,
      customers: [],
      nextCustomerTimer: 9999,
    },
  };
}

function kitchenEmployeePositions(
  state: GameState,
  id:
    | 'autoCook'
    | 'marketRunner'
    | 'autoTrash'
    | 'feeder'
    | 'cat'
    | 'harvester',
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
        timer: 0,
      },
    },
  };
}

/** Steps only the employee lanes (no farm/kitchen/economy ticks). */
function runEmployeeSteps(
  state: GameState,
  seconds: number,
  dt = 0.05,
): GameState {
  const next: GameState = {
    ...state,
    employees: Object.fromEntries(
      Object.entries(state.employees).map(([id, employee]) => [
        id,
        { ...employee, path: employee.path.map((point) => ({ ...point })) },
      ]),
    ) as GameState['employees'],
  };
  const steps = Math.ceil(seconds / dt);
  for (let index = 0; index < steps; index += 1) {
    updateEmployees(next, dt, []);
  }
  return next;
}

/** Steps the employee lanes until `predicate` holds (bounded by `maxSeconds`). */
function stepEmployeesUntil(
  state: GameState,
  predicate: (state: GameState) => boolean,
  maxSeconds = 60,
  dt = 0.05,
): GameState {
  const next: GameState = {
    ...state,
    employees: Object.fromEntries(
      Object.entries(state.employees).map(([id, employee]) => [
        id,
        { ...employee, path: employee.path.map((point) => ({ ...point })) },
      ]),
    ) as GameState['employees'],
  };
  const steps = Math.ceil(maxSeconds / dt);
  for (let index = 0; index < steps; index += 1) {
    if (predicate(next)) {
      break;
    }
    updateEmployees(next, dt, []);
  }
  return next;
}

describe('egg tower automation v4 employees', () => {
  it('keeps the collector goal locked behind the barn', () => {
    const base = quietState(createInitialState());
    const ready: GameState = {
      ...base,
      automation: { ...base.automation, autoCollector: true },
      coops: base.coops.map((coop) => ({ ...coop, eggs: 3, rotten: 0 })),
    };
    const next = stepMany(place(ready, { x: 0.5, z: 8.5 }), 10);
    expect(next.coops[0]?.eggs).toBe(3);
    expect(next.kitchen.raw).toBe(0);
    expect(next.employees.autoCollector.goal).toBe('idle');
    expect(next.employees.autoCollector.path).toEqual([]);
  });

  it('uses the role carry capacity for the collector full check', () => {
    const base = quietState(withBarn(createInitialState()));
    const capacity = getDerivedStats(base.upgrades).employeeCapacity;
    const ready: GameState = {
      ...base,
      automation: { ...base.automation, autoCollector: true },
      coops: base.coops.map((coop) => ({ ...coop, eggs: 2, rotten: 0 })),
      employees: {
        ...base.employees,
        autoCollector: {
          ...base.employees.autoCollector,
          carriedRaw: capacity,
        },
      },
    };
    const atCoop = place(ready, { x: 0.5, z: 8.5 });
    const next = stepMany(atCoop, 1);
    // Full collector heads to the kitchen instead of trying to pick up more.
    expect(next.coops[0]?.eggs).toBe(2);
    expect(next.employees.autoCollector.carriedRaw).toBe(capacity);
  });

  it('keeps the cook at the barn window for mill, bake and churn work', () => {
    const base = quietState(withBarn(createInitialState(), 5));
    const window = STATION_POINTS.kitchen;
    const setCook = (state: GameState): GameState => ({
      ...state,
      automation: { ...state.automation, autoCook: true },
      coops: base.coops.map((coop) => ({ ...coop, hens: 0 })),
    });

    const milling = setCook(
      kitchenEmployeePositions(
        {
          ...base,
          buildings: { ...base.buildings, bakery: true },
          kitchen: { ...base.kitchen, raw: 0, flour: 0 },
        },
        'autoCook',
        window.x,
        window.z,
      ),
    );
    const milled = stepMany(place(milling, { x: 0.5, z: 8.5 }), 5);
    expect(milled.kitchen.flour).toBeGreaterThan(0);
    expect(milled.buildings.silo.wheat).toBeLessThan(5);

    // Existing flour with no raw eggs still lets the cook keep milling
    // instead of idling until a bake is possible.
    const refilling = setCook(
      kitchenEmployeePositions(
        {
          ...base,
          buildings: { ...base.buildings, bakery: true },
          kitchen: { ...base.kitchen, raw: 0, flour: 2, flourRotten: 0 },
        },
        'autoCook',
        window.x,
        window.z,
      ),
    );
    const refilled = stepMany(place(refilling, { x: 0.5, z: 8.5 }), 5);
    expect(refilled.kitchen.flour).toBeGreaterThan(2);

    const baking = setCook(
      kitchenEmployeePositions(
        {
          ...base,
          buildings: {
            ...base.buildings,
            bakery: true,
            silo: { ...base.buildings.silo, wheat: 0 },
          },
          kitchen: { ...base.kitchen, raw: 6, flour: 2, bread: 0 },
        },
        'autoCook',
        window.x,
        window.z,
      ),
    );
    const baked = stepMany(place(baking, { x: 0.5, z: 8.5 }), 8);
    expect(baked.stats.breadBaked).toBeGreaterThan(0);
    expect(baked.kitchen.bread).toBeGreaterThan(0);

    const churning = setCook(
      kitchenEmployeePositions(
        {
          ...base,
          buildings: {
            ...base.buildings,
            dairy: {
              ...base.buildings.dairy,
              built: true,
              cows: 0,
            },
            silo: { ...base.buildings.silo, wheat: 0 },
          },
          kitchen: { ...base.kitchen, raw: 0, milk: 4 },
        },
        'autoCook',
        window.x,
        window.z,
      ),
    );
    const churned = stepMany(place(churning, { x: 0.5, z: 8.5 }), 10);
    expect(churned.stats.cheeseMade + churned.stats.butterMade).toBeGreaterThan(
      0,
    );
  });

  it('carries bread, milk, cheese and butter to the stand and keeps milk in stock', () => {
    const base = quietState(withBarn(createInitialState()));
    const loaded = kitchenEmployeePositions(
      {
        ...base,
        automation: { ...base.automation, marketRunner: true },
        coops: base.coops.map((coop) => ({ ...coop, hens: 0 })),
        kitchen: { ...base.kitchen, bread: 1, milk: 1, cheese: 1, butter: 1 },
        buildings: {
          ...base.buildings,
          bakery: true,
          silo: { ...base.buildings.silo, wheat: 0 },
          dairy: { ...base.buildings.dairy, built: true, milk: 0 },
        },
      },
      'marketRunner',
      STATION_POINTS.kitchen.x,
      STATION_POINTS.kitchen.z,
    );
    const away = place(loaded, { x: 0.5, z: 8.5 });
    const next = stepMany(away, 60);
    const stand = next.market.stand;
    expect(stand.bread).toBe(1);
    expect(stand.milk).toBe(1);
    expect(stand.cheese).toBe(1);
    expect(stand.butter).toBe(1);
    expect(getStandTotal(stand)).toBe(4);
    expect(next.kitchen.bread).toBe(0);
    expect(next.kitchen.milk).toBe(0);
  });

  it('falls back to raw eggs for the stand carrier when no specialty goods exist', () => {
    const base = quietState(withBarn(createInitialState()));
    const ready: GameState = kitchenEmployeePositions(
      {
        ...base,
        automation: { ...base.automation, marketRunner: true },
        coops: base.coops.map((coop) => ({ ...coop, hens: 0 })),
        kitchen: { ...base.kitchen, raw: 2, cooked: 0 },
      },
      'marketRunner',
      STATION_POINTS.kitchen.x,
      STATION_POINTS.kitchen.z,
    );
    const next = stepMany(place(ready, { x: 0.5, z: 8.5 }), 20);
    expect(next.market.stand.raw).toBe(2);
    expect(next.kitchen.raw).toBe(0);
  });

  it('counts milk and rotten stock in stand capacity so the carrier waits when full', () => {
    const base = quietState(withBarn(createInitialState()));
    const capacity = getDerivedStats(base.upgrades).queueStandCapacity;
    const ready: GameState = {
      ...base,
      automation: { ...base.automation, marketRunner: true },
      market: {
        ...base.market,
        stand: {
          ...base.market.stand,
          milk: capacity - 1,
          cheeseRotten: 1,
        },
      },
      employees: {
        ...base.employees,
        marketRunner: {
          ...base.employees.marketRunner,
          x: STATION_POINTS.stand.x,
          z: STATION_POINTS.stand.z,
          goal: 'deliver-stand',
          path: [],
          carriedSpecialty: [{ product: 'milk', count: 2 }],
        },
      },
    };
    const waiting = stepMany(ready, 2);
    expect(waiting.employees.marketRunner.carriedSpecialty[0]?.count).toBe(2);
    expect(waiting.market.stand.milk).toBe(capacity - 1);
  });

  it('clears spoiled specialty goods with goodsTrashed accounting', () => {
    const base = quietState(withBarn(createInitialState()));
    const ready: GameState = {
      ...base,
      nextWeaselTimer: 9999,
      automation: { ...base.automation, autoTrash: true },
      coops: base.coops.map((coop) => ({
        ...coop,
        hens: 0,
        eggs: 0,
        rotten: 0,
      })),
      kitchen: {
        ...base.kitchen,
        raw: 0,
        cooked: 0,
        rawRotten: 1,
        cookedRotten: 0,
        breadRotten: 2,
        milkRotten: 1,
        cheeseRotten: 0,
        butterRotten: 0,
        flourRotten: 0,
      },
      market: {
        ...base.market,
        customers: [],
        stand: {
          ...base.market.stand,
          breadRotten: 1,
          milkRotten: 0,
          cheeseRotten: 1,
          butterRotten: 0,
          rawRotten: 0,
          cookedRotten: 0,
        },
      },
    };
    const cleared = stepMany(ready, 60);
    expect(cleared.kitchen.rawRotten).toBe(0);
    expect(cleared.kitchen.breadRotten).toBe(0);
    expect(cleared.kitchen.milkRotten).toBe(0);
    expect(cleared.market.stand.breadRotten).toBe(0);
    expect(cleared.market.stand.cheeseRotten).toBe(0);
    expect(cleared.stats.eggsTrashed).toBe(1);
    expect(cleared.stats.goodsTrashed).toBe(5);
    expect(cleared.employees.autoTrash.carriedSpecialty).toEqual([]);
    expect(cleared.employees.autoTrash.carriedRotten).toBe(0);
  });

  it('keeps the harvester wheat-only and clears no milk from the dairy', () => {
    const base = quietState(createInitialState());
    const ready: GameState = {
      ...base,
      automation: { ...base.automation, harvester: true },
      upgrades: { ...base.upgrades, harvester: 2 },
      coops: base.coops.map((coop) => ({ ...coop, hens: 0, eggs: 0 })),
      buildings: {
        ...base.buildings,
        scythe: true,
        silo: { ...base.buildings.silo, built: true, wheat: 0 },
        dairy: { ...base.buildings.dairy, built: true, milk: 5 },
        wheatField: base.buildings.wheatField.map((clump) => ({
          ...clump,
          regrowTimer: 0,
        })),
      },
    };
    const next = stepMany(place(ready, { x: 0.5, z: 8.5 }), 30);
    expect(next.buildings.silo.wheat).toBeGreaterThan(0);
    expect(next.buildings.dairy.milk).toBeGreaterThanOrEqual(5);
    expect(next.stats.milkCollected).toBe(0);
    expect(next.employees.harvester.carriedMilk).toBe(0);
    expect(next.employees.harvester.carriedSpecialty).toEqual([]);
  });

  it('keeps the harvester parked until its upgrade track owns it', () => {
    const base = quietState(createInitialState());
    const unowned: GameState = {
      ...base,
      automation: { ...base.automation, harvester: true },
      buildings: {
        ...base.buildings,
        silo: { ...base.buildings.silo, built: true, wheat: 0 },
        wheatField: base.buildings.wheatField.map((clump) => ({
          ...clump,
          regrowTimer: 0,
        })),
      },
    };
    const parked = runEmployeeSteps(
      kitchenEmployeePositions(
        unowned,
        'harvester',
        getBarnSiloPoint().x,
        getBarnSiloPoint().z,
      ),
      5,
    );
    expect(parked.stats.wheatHarvested).toBe(0);
    expect(parked.employees.harvester.goal).toBe('idle');
    expect(parked.employees.harvester.carriedWheat).toBe(0);

    // The `harvester` upgrade level, not a hire pad, owns the machine.
    const owned: GameState = {
      ...parked,
      upgrades: { ...parked.upgrades, harvester: 2 },
      employees: {
        ...parked.employees,
        harvester: {
          ...parked.employees.harvester,
          goal: 'idle',
          path: [],
        },
      },
    };
    const working = runEmployeeSteps(owned, 20);
    expect(working.stats.wheatHarvested).toBeGreaterThan(0);
  });

  it('soft-separates the harvester instead of hard-colliding', () => {
    const base = quietState(createInitialState());
    const silo = getBarnSiloPoint();
    const ready: GameState = {
      ...base,
      automation: { ...base.automation, harvester: true },
      upgrades: { ...base.upgrades, harvester: 2 },
      coops: base.coops.map((coop) => ({ ...coop, hens: 0 })),
      buildings: {
        ...base.buildings,
        silo: {
          ...base.buildings.silo,
          built: true,
          wheat: getSiloCapacity(base.buildings.silo.level),
        },
      },
      employees: {
        ...base.employees,
        harvester: {
          ...base.employees.harvester,
          x: silo.x,
          z: silo.z,
          goal: 'idle',
          path: [],
        },
      },
      worker: { ...base.worker, x: silo.x + 0.1, z: silo.z },
    };
    const next = stepSimulation(ready, IDLE_INPUT, MAX_STEP_SECONDS);
    const moved = Math.hypot(
      next.employees.harvester.x - (silo.x + 0.1),
      next.employees.harvester.z - silo.z,
    );
    expect(moved).toBeGreaterThan(0.1);
  });

  it('returns and caps carried goods when firing employees', () => {
    const base = quietState(withBarn(createInitialState()));
    const carried: GameState = {
      ...base,
      automation: { ...base.automation, marketRunner: true },
      kitchen: {
        ...base.kitchen,
        bread: BREAD_CAPACITY - 1,
        milk: DAIRY_PRODUCT_CAPACITY - 1,
      },
      employees: {
        ...base.employees,
        marketRunner: {
          ...base.employees.marketRunner,
          carriedRaw: 2,
          carriedCooked: 1,
          carriedRotten: 1,
          carriedSpecialty: [
            { product: 'bread', count: 3 },
            { product: 'milk', count: 3 },
            { product: 'cheese', count: 2 },
            { product: 'butter', count: 2 },
          ],
        },
      },
    };
    const fired = fireEmployee(carried, 'marketRunner');
    expect(fired.kitchen.bread).toBe(BREAD_CAPACITY);
    expect(fired.kitchen.milk).toBe(DAIRY_PRODUCT_CAPACITY);
    expect(fired.kitchen.cheese).toBe(2);
    expect(fired.kitchen.butter).toBe(2);
    expect(fired.stats.eggsTrashed).toBe(1);
    expect(fired.stats.goodsTrashed).toBe(4);
    expect(fired.employees.marketRunner.carriedSpecialty).toEqual([]);
    expect(fired.employees.marketRunner.carriedWheat).toBe(0);
    expect(fired.employees.marketRunner.carriedMilk).toBe(0);

    const harvester: GameState = {
      ...base,
      automation: { ...base.automation, harvester: true },
      upgrades: { ...base.upgrades, harvester: 2 },
      buildings: {
        ...base.buildings,
        silo: {
          ...base.buildings.silo,
          wheat: getSiloCapacity(base.buildings.silo.level) - 1,
        },
        dairy: {
          ...base.buildings.dairy,
          built: true,
          milk: 7,
        },
      },
      employees: {
        ...base.employees,
        harvester: {
          ...base.employees.harvester,
          carriedWheat: 5,
          carriedMilk: 3,
        },
      },
    };
    const firedHarvester = fireEmployee(harvester, 'harvester');
    expect(firedHarvester.buildings.silo.wheat).toBe(
      getSiloCapacity(base.buildings.silo.level),
    );
    expect(firedHarvester.buildings.dairy.milk).toBe(8);
    expect(firedHarvester.stats.goodsTrashed).toBe(2 + 4);
    expect(firedHarvester.stats.eggsTrashed).toBe(0);

    const trash: GameState = {
      ...base,
      automation: { ...base.automation, autoTrash: true },
      employees: {
        ...base.employees,
        autoTrash: {
          ...base.employees.autoTrash,
          carriedRotten: 2,
          carriedSpecialty: [{ product: 'bread', count: 2 }],
        },
      },
    };
    const firedTrash = fireEmployee(trash, 'autoTrash');
    expect(firedTrash.stats.eggsTrashed).toBe(2);
    expect(firedTrash.stats.goodsTrashed).toBe(2);
  });

  it('does not mint silo wheat when the feeder or cat is dismissed', () => {
    const base = quietState(withBarn(createInitialState()));
    const ready: GameState = {
      ...base,
      automation: { ...base.automation, feeder: true, cat: true },
      buildings: {
        ...base.buildings,
        silo: { ...base.buildings.silo, wheat: 3 },
      },
      employees: {
        ...base.employees,
        feeder: {
          ...base.employees.feeder,
          carriedWheat: 4,
          carriedRaw: 1,
        },
        cat: {
          ...base.employees.cat,
          carriedRaw: 1,
        },
      },
    };
    const fired = fireEmployee(fireEmployee(ready, 'feeder'), 'cat');
    // The Caretaker's load is symbolic, so it never returns wheat to stock.
    expect(fired.buildings.silo.wheat).toBe(3);
    expect(fired.kitchen.raw).toBe(0);
    expect(fired.employees.feeder.carriedWheat).toBe(0);
    expect(fired.employees.cat.carriedRaw).toBe(0);
  });

  it('keeps the caretaker carrying wheat between the silo and both animal gates', () => {
    const base = quietState(withBarn(createInitialState(), 12));
    const silo = getBarnSiloPoint();
    const chickenGate = getCoopFrontPoint(base.coops[0] ?? { x: 0, z: 0 });
    const cattleGate = getDairyGatePoint();
    const ready: GameState = {
      ...base,
      automation: { ...base.automation, feeder: true },
      buildings: {
        ...base.buildings,
        dairy: { ...base.buildings.dairy, built: true, cows: 1 },
      },
      employees: {
        ...base.employees,
        feeder: {
          ...base.employees.feeder,
          x: silo.x,
          z: silo.z,
          goal: 'idle',
          path: [],
          timer: 0,
        },
      },
    };

    const loaded = stepEmployeesUntil(
      ready,
      (state) => state.employees.feeder.carriedWheat > 0,
    );
    expect(loaded.employees.feeder.goal).toBe('feeder-deliver');
    // Delivery is cosmetic: the silo stock is untouched.
    expect(loaded.buildings.silo.wheat).toBe(12);

    const atChicken = stepEmployeesUntil(
      loaded,
      (state) => state.employees.feeder.goal === 'feeder-chicken',
    );
    expect(atChicken.employees.feeder.targetCoop).toBe(0);
    expect(
      Math.hypot(
        atChicken.employees.feeder.x - chickenGate.x,
        atChicken.employees.feeder.z - chickenGate.z,
      ),
    ).toBeLessThan(1);

    const unloaded = stepEmployeesUntil(
      atChicken,
      (state) => state.employees.feeder.carriedWheat === 0,
    );
    expect(unloaded.employees.feeder.goal).toBe('load-silo');
    // Loop turns to the other yard after the chicken gate.
    expect(unloaded.employees.feeder.targetCoop).toBe(1);

    const atCattle = stepEmployeesUntil(
      unloaded,
      (state) => state.employees.feeder.goal === 'feeder-cattle',
    );
    expect(
      Math.hypot(
        atCattle.employees.feeder.x - cattleGate.x,
        atCattle.employees.feeder.z - cattleGate.z,
      ),
    ).toBeLessThan(1);
    expect(atCattle.buildings.silo.wheat).toBe(12);
  });

  it('parks the caretaker when no animal yard or silo exists', () => {
    const base = quietState(createInitialState());
    const silo = getBarnSiloPoint();
    const withoutYards: GameState = {
      ...base,
      automation: { ...base.automation, feeder: true },
      employees: {
        ...base.employees,
        feeder: {
          ...base.employees.feeder,
          x: silo.x,
          z: silo.z,
          goal: 'idle',
          path: [],
          timer: 0,
        },
      },
    };
    const parked = runEmployeeSteps(withoutYards, 5);
    expect(parked.employees.feeder.goal).toBe('idle');
    expect(parked.employees.feeder.carriedWheat).toBe(0);

    // A built yard without silo wheat is equally idle.
    const withYard: GameState = {
      ...quietState(withBarn(createInitialState(), 0)),
      automation: { ...base.automation, feeder: true },
      employees: {
        ...base.employees,
        feeder: {
          ...base.employees.feeder,
          x: silo.x,
          z: silo.z,
          goal: 'idle',
          path: [],
          timer: 0,
        },
      },
    };
    const empty = runEmployeeSteps(withYard, 5);
    expect(empty.employees.feeder.goal).toBe('idle');
    expect(empty.employees.feeder.carriedWheat).toBe(0);
  });

  it('costs no payroll for the cat and excludes it from the full crew', () => {
    const base = createInitialState();
    expect(
      getPayrollPerMinute({ automation: { ...base.automation, cat: true } }),
    ).toBe(0);
    expect(
      getPayrollPerMinute({ automation: { ...base.automation, feeder: true } }),
    ).toBe(4);
    expect(FULL_CREW_ORDER).toEqual([
      'autoCollector',
      'autoCook',
      'marketRunner',
      'autoTrash',
      'feeder',
    ]);
  });

  it('roams the cat across walkable grass with deterministic RNG use', () => {
    const base = quietState(createInitialState());
    const ready: GameState = {
      ...base,
      automation: { ...base.automation, cat: true },
    };

    const first = runEmployeeSteps(ready, 12);
    const second = runEmployeeSteps(ready, 12);
    // Same seed + same inputs = same route, goals and rng progression.
    expect(second.employees.cat).toEqual(first.employees.cat);
    expect(second.rngState).toBe(first.rngState);
    expect(first.rngState).not.toBe(base.rngState);

    const cat = first.employees.cat;
    expect(['cat-walk', 'cat-run', 'cat-sit']).toContain(cat.goal);
    expect(cat.carriedRaw).toBe(0);
    expect(cat.carriedWheat).toBe(0);
    expect(cat.carriedSpecialty).toEqual([]);
    expect(first.stats.eggsCollected).toBe(0);
    expect(first.stats.eggsLaid).toBe(0);

    // It may leave the dirt: the cat roams the whole walkable farm.
    const roam = runEmployeeSteps(ready, 30);
    const homeDistance = Math.hypot(
      roam.employees.cat.x - base.employees.cat.x,
      roam.employees.cat.z - base.employees.cat.z,
    );
    expect(homeDistance).toBeGreaterThan(1);
    expect(roam.employees.cat.x).toBeGreaterThanOrEqual(FARM_BOUNDS.minX);
    expect(roam.employees.cat.x).toBeLessThanOrEqual(FARM_BOUNDS.maxX);
    expect(roam.employees.cat.z).toBeGreaterThanOrEqual(FARM_BOUNDS.minZ);
    expect(roam.employees.cat.z).toBeLessThanOrEqual(FARM_BOUNDS.maxZ);
  });

  it('sits the cat down after a walk before wandering on', () => {
    const base = quietState(createInitialState());
    const ready: GameState = {
      ...base,
      automation: { ...base.automation, cat: true },
    };
    const step = runEmployeeSteps(ready, 0.05);
    const target = step.employees.cat.destination;
    expect(target).not.toBeNull();
    // Snapping the cat onto its own goal forces the arrival branch.
    const arrived: GameState = {
      ...step,
      employees: {
        ...step.employees,
        cat: {
          ...step.employees.cat,
          x: target?.x ?? 0,
          z: target?.z ?? 0,
          path: [],
        },
      },
    };
    const sitting = runEmployeeSteps(arrived, 0.05);
    expect(sitting.employees.cat.goal).toBe('cat-sit');
    expect(sitting.employees.cat.timer).toBeGreaterThan(0);
    expect(sitting.employees.cat.path).toEqual([]);

    const movedOn = runEmployeeSteps(sitting, 6);
    expect(movedOn.employees.cat.goal).not.toBe('cat-sit');
  });

  it('has no farmhand references in automation and employee state', () => {
    const state = createInitialState();
    expect(Object.keys(state.automation).sort()).toEqual([
      'autoCollector',
      'autoCook',
      'autoTrash',
      'cat',
      'feeder',
      'harvester',
      'marketRunner',
    ]);
    expect(Object.keys(state.employees).sort()).toEqual([
      'autoCollector',
      'autoCook',
      'autoTrash',
      'cat',
      'feeder',
      'harvester',
      'marketRunner',
    ]);
    expect(Object.keys(state.automation)).not.toContain('farmhand');
    expect(Object.keys(state.employees)).not.toContain('farmhand');
  });
});
