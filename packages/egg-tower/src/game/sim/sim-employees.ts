import { buildingsConfig, productionConfig, simulationConfig } from '#/config';
import {
  getCoopEggCapacityForPurchases,
  getDairyCapacity,
  getDerivedStats,
  getSiloCapacity,
} from '#/game/derived-stats';
import { AUTOMATION_ORDER, type AutomationId } from '#/game/progression';
import type { EmployeeState, GameState, SimulationEvent } from '#/game/types';
import { stepCat } from './employees/cat';
import { stepCollector } from './employees/collector';
import { stepCook } from './employees/cook';
import { stepFeeder } from './employees/feeder';
import { stepHarvester } from './employees/harvester';
import { stepMilkHand } from './employees/milk-hand';
import {
  dropStalledRoute,
  type EmployeeStep,
  stepIdleWander,
} from './employees/movement';
import { stepRunner } from './employees/runner';
import { stepShopkeeper } from './employees/shopkeeper';
import { createEmployeeState } from './employees/state';
import { stepTrashCollector } from './employees/trash';
import { ageCarriedEggs } from './rot';

function resetEmployee(employee: EmployeeState): EmployeeState {
  return createEmployeeState(employee.id);
}

function returnWheatToSilo(
  buildings: GameState['buildings'],
  purchases: GameState['purchases'],
  employee: EmployeeState,
): { buildings: GameState['buildings']; goodsTrashed: number } {
  const carry = Math.floor(employee.carriedWheat);
  if (carry <= 0) {
    return { buildings, goodsTrashed: 0 };
  }
  const room = Math.max(
    0,
    Math.floor(getSiloCapacity(purchases.silo) - buildings.silo.wheat),
  );
  const returned = Math.min(room, carry);
  return {
    buildings: {
      ...buildings,
      silo: { ...buildings.silo, wheat: buildings.silo.wheat + returned },
    },
    // Wheat is a non-egg good; overflow beyond the silo is discarded.
    goodsTrashed: carry - returned,
  };
}

function returnMilkToDairy(
  buildings: GameState['buildings'],
  employee: EmployeeState,
): { buildings: GameState['buildings']; goodsTrashed: number } {
  const carry = Math.floor(employee.carriedMilk);
  if (carry <= 0) {
    return { buildings, goodsTrashed: 0 };
  }
  const room = Math.max(
    0,
    Math.floor(getDairyCapacity(1) - buildings.dairy.milk),
  );
  const returned = Math.min(room, carry);
  return {
    buildings: {
      ...buildings,
      dairy: { ...buildings.dairy, milk: buildings.dairy.milk + returned },
    },
    // Milk is a specialty good; overflow beyond the dairy is discarded.
    goodsTrashed: carry - returned,
  };
}

function returnEggsToKitchen(
  kitchen: GameState['kitchen'],
  derived: ReturnType<typeof getDerivedStats>,
  employee: EmployeeState,
): { kitchen: GameState['kitchen']; eggsTrashed: number } {
  const raw = Math.floor(employee.carriedRaw);
  const cooked = Math.floor(employee.carriedCooked);
  const rawRoom = Math.max(
    0,
    Math.floor(derived.kitchenRawCapacity - kitchen.raw - kitchen.rawRotten),
  );
  const cookedRoom = Math.max(
    0,
    Math.floor(
      derived.kitchenCookedCapacity - kitchen.cooked - kitchen.cookedRotten,
    ),
  );
  const returnedRaw = Math.min(rawRoom, raw);
  const returnedCooked = Math.min(cookedRoom, cooked);
  return {
    kitchen: {
      ...kitchen,
      raw: kitchen.raw + returnedRaw,
      cooked: kitchen.cooked + returnedCooked,
    },
    eggsTrashed: raw - returnedRaw + (cooked - returnedCooked),
  };
}

function returnSpecialtyToKitchen(
  kitchen: GameState['kitchen'],
  carried: EmployeeState['carriedSpecialty'],
): { kitchen: GameState['kitchen']; goodsTrashed: number } {
  let nextKitchen = kitchen;
  let goodsTrashed = 0;
  for (const item of carried) {
    const count = Math.floor(item.count);
    if (count <= 0) {
      continue;
    }
    switch (item.product) {
      case 'bread': {
        const room = Math.max(
          0,
          Math.floor(
            productionConfig.breadCapacity -
              nextKitchen.bread -
              nextKitchen.breadRotten,
          ),
        );
        const returned = Math.min(room, count);
        nextKitchen = { ...nextKitchen, bread: nextKitchen.bread + returned };
        goodsTrashed += count - returned;
        break;
      }
      case 'milk': {
        const room = Math.max(
          0,
          Math.floor(
            buildingsConfig.dairy.productCapacity -
              nextKitchen.milk -
              nextKitchen.milkRotten,
          ),
        );
        const returned = Math.min(room, count);
        nextKitchen = { ...nextKitchen, milk: nextKitchen.milk + returned };
        goodsTrashed += count - returned;
        break;
      }
      case 'cheese': {
        const room = Math.max(
          0,
          Math.floor(
            buildingsConfig.dairy.productCapacity -
              nextKitchen.cheese -
              nextKitchen.cheeseRotten,
          ),
        );
        const returned = Math.min(room, count);
        nextKitchen = { ...nextKitchen, cheese: nextKitchen.cheese + returned };
        goodsTrashed += count - returned;
        break;
      }
      case 'butter': {
        const room = Math.max(
          0,
          Math.floor(
            buildingsConfig.dairy.productCapacity -
              nextKitchen.butter -
              nextKitchen.butterRotten,
          ),
        );
        const returned = Math.min(room, count);
        nextKitchen = { ...nextKitchen, butter: nextKitchen.butter + returned };
        goodsTrashed += count - returned;
        break;
      }
      case 'flour': {
        const room = Math.max(
          0,
          Math.floor(
            productionConfig.flourCapacity -
              nextKitchen.flour -
              nextKitchen.flourRotten,
          ),
        );
        const returned = Math.min(room, count);
        nextKitchen = { ...nextKitchen, flour: nextKitchen.flour + returned };
        goodsTrashed += count - returned;
        break;
      }
      default:
        goodsTrashed += count;
    }
  }
  return { kitchen: nextKitchen, goodsTrashed };
}

function returnEggsToCoop(
  coops: GameState['coops'],
  purchases: GameState['purchases'],
  employee: EmployeeState,
): { coops: GameState['coops']; eggsTrashed: number } {
  const total =
    Math.floor(employee.carriedRaw) + Math.floor(employee.carriedCooked);
  if (total <= 0) {
    return { coops, eggsTrashed: 0 };
  }
  const coopIndex = coops.findIndex((entry) => entry.unlocked);
  const coop = coopIndex >= 0 ? coops[coopIndex] : undefined;
  if (!coop) {
    return { coops, eggsTrashed: total };
  }
  const room = Math.max(
    0,
    Math.floor(
      getCoopEggCapacityForPurchases(purchases) - coop.eggs - coop.rotten,
    ),
  );
  const returned = Math.min(room, total);
  return {
    coops: coops.map((entry, index) =>
      index === coopIndex ? { ...entry, eggs: entry.eggs + returned } : entry,
    ),
    eggsTrashed: total - returned,
  };
}

/**
 * Roles that hold stock picked out of real farm storage. The Caretaker's
 * wheat load is symbolic (the silo is never debited), so returning it would
 * mint wheat; the cat never carries anything at all.
 */
const STOCK_CARRYING_ROLES: readonly AutomationId[] = [
  'autoCollector',
  'autoCook',
  'marketRunner',
  'autoTrash',
  'harvester',
  'milkHand',
];

function carriesRealStock(id: AutomationId): boolean {
  return STOCK_CARRYING_ROLES.includes(id);
}

/**
 * Fires a hired employee with no refund. Carried fresh eggs are returned to
 * their nearest source stock (any overflow is discarded), carried wheat/milk
 * goes back to the silo/dairy, carried specialty goods go back to the barn
 * kitchen within its capacities, and carried rotten goods go to the trash.
 * The harvester machine (upgrade-track owned) returns its real wheat load the
 * same way; the feeder and cat hold no real stock.
 */
export function fireEmployee(state: GameState, id: AutomationId): GameState {
  if (!state.automation[id]) {
    return state;
  }
  const employee = state.employees[id];
  let eggsTrashed = 0;
  let goodsTrashed = 0;
  let nextCoops = state.coops;
  let nextKitchen = state.kitchen;
  let nextBuildings = state.buildings;
  if (employee && carriesRealStock(id)) {
    eggsTrashed += Math.floor(employee.carriedRotten);
    const wheatResult = returnWheatToSilo(
      nextBuildings,
      state.purchases,
      employee,
    );
    nextBuildings = wheatResult.buildings;
    goodsTrashed += wheatResult.goodsTrashed;
    const milkResult = returnMilkToDairy(nextBuildings, employee);
    nextBuildings = milkResult.buildings;
    goodsTrashed += milkResult.goodsTrashed;
    if (id === 'milkHand') {
      // Only milk is real stock for this role; fresh/rotten egg fields stay 0.
    } else if (id === 'autoCollector') {
      const coopResult = returnEggsToCoop(nextCoops, state.purchases, employee);
      nextCoops = coopResult.coops;
      eggsTrashed += coopResult.eggsTrashed;
    } else {
      const derived = getDerivedStats(state.purchases);
      const eggResult = returnEggsToKitchen(nextKitchen, derived, employee);
      nextKitchen = eggResult.kitchen;
      eggsTrashed += eggResult.eggsTrashed;
    }
    if (id === 'autoTrash') {
      // A trash collector's carried specialty entries are spoiled goods it
      // picked up from stock, so firing sends them to the trash.
      goodsTrashed += employee.carriedSpecialty.reduce(
        (total, item) => total + Math.max(0, Math.floor(item.count)),
        0,
      );
    } else {
      const specialtyResult = returnSpecialtyToKitchen(
        nextKitchen,
        employee.carriedSpecialty,
      );
      nextKitchen = specialtyResult.kitchen;
      goodsTrashed += specialtyResult.goodsTrashed;
    }
  }
  return {
    ...state,
    automation: { ...state.automation, [id]: false },
    employees: employee
      ? { ...state.employees, [id]: resetEmployee(employee) }
      : state.employees,
    coops: nextCoops,
    kitchen: nextKitchen,
    buildings: nextBuildings,
    stats: {
      ...state.stats,
      eggsTrashed: state.stats.eggsTrashed + eggsTrashed,
      goodsTrashed: state.stats.goodsTrashed + goodsTrashed,
    },
  };
}

function updateEmployeeCarryRot(
  employee: EmployeeState,
  dt: number,
  rotMultiplier = 1,
): number {
  return ageCarriedEggs(employee, dt, rotMultiplier);
}

/**
 * Every id the simulation steps: the hired roles plus the harvester machine,
 * which is driven by the `harvester` upgrade track rather than a hire pad.
 */
const SIMULATED_EMPLOYEE_ORDER: readonly AutomationId[] = [
  ...AUTOMATION_ORDER,
  'harvester',
];

/**
 * True when the role is on the farm right now. Hires follow their
 * `automation` lock; the harvester machine follows its `harvester` upgrade
 * track level only.
 */
export function isEmployeeActive(state: GameState, id: AutomationId): boolean {
  // The harvester is a machine owned by its upgrade track, never a hire pad.
  if (id === 'harvester') {
    return state.purchases.harvester >= 1;
  }
  return state.automation[id];
}

const EMPLOYEE_STEPS: Record<AutomationId, EmployeeStep> = {
  autoCollector: stepCollector,
  autoCook: stepCook,
  marketRunner: stepRunner,
  autoTrash: stepTrashCollector,
  feeder: stepFeeder,
  cat: stepCat,
  milkHand: stepMilkHand,
  shopkeeper: stepShopkeeper,
  harvester: stepHarvester,
};

export function updateEmployees(
  state: GameState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (state.accounting.payrollUnpaid) {
    return;
  }
  for (const id of SIMULATED_EMPLOYEE_ORDER) {
    if (!isEmployeeActive(state, id)) {
      continue;
    }
    const employee = state.employees[id];
    if (!employee) {
      continue;
    }
    if (employee.routeRetryTimer > 0) {
      employee.routeRetryTimer = Math.max(0, employee.routeRetryTimer - dt);
    }
    dropStalledRoute(employee, dt);
    const rotted = updateEmployeeCarryRot(
      employee,
      dt,
      getDerivedStats(state.purchases).rotMultiplier,
    );
    if (rotted > 0) {
      state.stats.eggsRotten += rotted;
    }
    EMPLOYEE_STEPS[id](state, employee, dt, events);
    // Roles only call `idle()` when they have nothing to do. If they still
    // stand idle after their own step (no work taken), roam slowly instead.
    if (id !== 'cat') {
      stepIdleWander(state, employee, dt);
    }
  }
}
