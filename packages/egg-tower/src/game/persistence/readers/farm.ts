import { clampInt, isRecord, readNonNegative } from '@maw/utils/sanitize';
import {
  buildingsConfig,
  economyConfig,
  farmConfig,
  productionConfig,
} from '#/config';
import {
  type getDerivedStats,
  getEmployeeCarryCapacity,
  getMilkStorageCapacity,
  getSiloCapacity,
  getTrashCapacity,
  getWheatClumpPositions,
} from '#/game/derived-stats';
import { roundCurrency } from '#/game/economy';
import { FARM_LAYOUT, getQueueSlot } from '#/game/layout/positions';
import { AUTOMATION_ORDER, type AutomationId } from '#/game/progression';
import type {
  BuildingsState,
  CustomerState,
  EmployeeState,
  GameState,
  KitchenState,
  PondFeedState,
  ProductId,
  UpgradeLevels,
  WheatClumpState,
} from '#/game/types';

function readEmployee(raw: unknown, fallback: EmployeeState): EmployeeState {
  if (!isRecord(raw)) {
    return fallback;
  }
  return {
    ...fallback,
    carriedRaw: readNonNegative(raw.carriedRaw),
    carriedCooked: readNonNegative(raw.carriedCooked),
    carriedRotten: readNonNegative(raw.carriedRotten),
    carriedRotTimer: Math.min(
      readNonNegative(raw.carriedRotTimer),
      economyConfig.rot.eggSeconds,
    ),
    carriedWheat: readNonNegative(raw.carriedWheat),
    carriedMilk: readNonNegative(raw.carriedMilk),
    carriedSpecialty: readSpecialtyCarry(raw.carriedSpecialty),
  };
}

function readSpecialtyCarry(
  raw: unknown,
): { product: ProductId; count: number }[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const result: { product: ProductId; count: number }[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) {
      continue;
    }
    const product = entry.product;
    if (
      product !== 'bread' &&
      product !== 'milk' &&
      product !== 'cheese' &&
      product !== 'butter'
    ) {
      continue;
    }
    const count = clampInt(entry.count, 0, 99);
    if (count > 0) {
      result.push({ product, count });
    }
  }
  return result;
}

function clampEmployeeCarry(
  employee: EmployeeState,
  capacity: number,
): EmployeeState {
  const rotten = Math.min(employee.carriedRotten, capacity);
  const specialty = employee.carriedSpecialty.reduce(
    (total, item) => total + item.count,
    0,
  );
  const freshCapacity = capacity - rotten - specialty;
  const freshTotal = employee.carriedRaw + employee.carriedCooked;
  if (freshTotal <= freshCapacity) {
    return { ...employee, carriedRotten: rotten };
  }
  const cooked = Math.min(employee.carriedCooked, freshCapacity);
  return {
    ...employee,
    carriedRotten: rotten,
    carriedCooked: cooked,
    carriedRaw: Math.max(
      0,
      Math.min(employee.carriedRaw, freshCapacity - cooked),
    ),
  };
}

const EMPLOYEE_IDS: readonly AutomationId[] = [
  ...AUTOMATION_ORDER,
  'harvester',
];

export function readEmployees(
  raw: unknown,
  fallback: Record<AutomationId, EmployeeState>,
  upgrades: UpgradeLevels,
): Record<AutomationId, EmployeeState> {
  if (!isRecord(raw)) {
    return fallback;
  }
  const employees = {} as Record<AutomationId, EmployeeState>;
  for (const id of EMPLOYEE_IDS) {
    employees[id] = clampEmployeeCarry(
      readEmployee(raw[id], fallback[id]),
      getEmployeeCarryCapacity(upgrades, id),
    );
  }
  return employees;
}

const PURCHASE_BANK_KEY_ALIASES: Record<string, string> = {
  'datacenter-story': 'datacenter-block',
};

export function readPurchaseBanks(raw: unknown): Record<string, number> {
  if (!isRecord(raw)) {
    return {};
  }
  const banks: Record<string, number> = {};
  for (const [rawKey, value] of Object.entries(raw)) {
    const key = PURCHASE_BANK_KEY_ALIASES[rawKey] ?? rawKey;
    const amount = roundCurrency(readNonNegative(value));
    if (amount > 0) {
      banks[key] = (banks[key] ?? 0) + amount;
    }
  }
  return banks;
}

export function readKitchen(
  raw: unknown,
  derived: ReturnType<typeof getDerivedStats>,
  fallback: KitchenState,
): KitchenState {
  if (!isRecord(raw)) {
    return fallback;
  }
  return {
    ...fallback,
    raw: Math.floor(
      Math.min(readNonNegative(raw.raw), derived.kitchenRawCapacity),
    ),
    cooked: Math.floor(
      Math.min(readNonNegative(raw.cooked), derived.kitchenCookedCapacity),
    ),
    rawRotten: Math.floor(
      Math.min(readNonNegative(raw.rawRotten), derived.kitchenRawCapacity),
    ),
    cookedRotten: Math.floor(
      Math.min(
        readNonNegative(raw.cookedRotten),
        derived.kitchenCookedCapacity,
      ),
    ),
    cookTimer: readNonNegative(raw.cookTimer),
    rawRotTimer: Math.min(
      readNonNegative(raw.rawRotTimer),
      economyConfig.rot.eggSeconds,
    ),
    cookedRotTimer: Math.min(
      readNonNegative(raw.cookedRotTimer),
      economyConfig.rot.eggSeconds,
    ),
    flour: Math.min(
      Math.floor(readNonNegative(raw.flour)),
      productionConfig.flourCapacity,
    ),
    flourRotten: Math.min(
      Math.floor(readNonNegative(raw.flourRotten)),
      productionConfig.flourCapacity,
    ),
    bread: Math.min(
      Math.floor(readNonNegative(raw.bread)),
      productionConfig.breadCapacity,
    ),
    milk: Math.min(
      Math.floor(readNonNegative(raw.milk)),
      buildingsConfig.dairy.productCapacity,
    ),
    milkRotten: Math.min(
      Math.floor(readNonNegative(raw.milkRotten)),
      buildingsConfig.dairy.productCapacity,
    ),
    cheese: Math.min(
      Math.floor(readNonNegative(raw.cheese)),
      buildingsConfig.dairy.productCapacity,
    ),
    butter: Math.min(
      Math.floor(readNonNegative(raw.butter)),
      buildingsConfig.dairy.productCapacity,
    ),
    breadRotten: Math.min(
      Math.floor(readNonNegative(raw.breadRotten)),
      productionConfig.breadCapacity,
    ),
    cheeseRotten: Math.min(
      Math.floor(readNonNegative(raw.cheeseRotten)),
      buildingsConfig.dairy.productCapacity,
    ),
    butterRotten: Math.min(
      Math.floor(readNonNegative(raw.butterRotten)),
      buildingsConfig.dairy.productCapacity,
    ),
    bakeTimer: readNonNegative(raw.bakeTimer),
    churnTimer: readNonNegative(raw.churnTimer),
    millTimer: readNonNegative(raw.millTimer),
    flourRotTimer: Math.min(
      readNonNegative(raw.flourRotTimer),
      economyConfig.rot.eggSeconds,
    ),
    breadRotTimer: Math.min(
      readNonNegative(raw.breadRotTimer),
      economyConfig.rot.eggSeconds,
    ),
    milkRotTimer: Math.min(
      readNonNegative(raw.milkRotTimer),
      economyConfig.rot.eggSeconds,
    ),
    cheeseRotTimer: Math.min(
      readNonNegative(raw.cheeseRotTimer),
      economyConfig.rot.eggSeconds,
    ),
    butterRotTimer: Math.min(
      readNonNegative(raw.butterRotTimer),
      economyConfig.rot.eggSeconds,
    ),
  };
}

function readWheatField(): WheatClumpState[] {
  return getWheatClumpPositions().map((point, index) => ({
    id: index,
    x: point.x,
    z: point.z,
    regrowTimer: 0,
  }));
}

export function readBuildings(
  raw: unknown,
  initial: GameState,
  trashUpgradeLevel: number,
): BuildingsState {
  if (!isRecord(raw)) {
    return initial.buildings;
  }
  const siloRaw = isRecord(raw.silo) ? raw.silo : {};
  const dairyRaw = isRecord(raw.dairy) ? raw.dairy : {};
  const trashRaw = isRecord(raw.trash) ? raw.trash : {};
  const storageFlags = {
    eggStorage1: raw.eggStorage1 === true,
    eggStorage2: raw.eggStorage2 === true,
    breadStorage1: raw.breadStorage1 === true,
    breadStorage2: raw.breadStorage2 === true,
    milkStorage1: raw.milkStorage1 === true,
    milkStorage2: raw.milkStorage2 === true,
  };
  const siloLevel = clampInt(siloRaw.level, 1, buildingsConfig.silo.maxLevel);
  const trashLevel = clampInt(
    trashRaw.level,
    1,
    buildingsConfig.trash.maxLevel,
  );
  return {
    chickenArea: raw.chickenArea === true,
    chickenBank: roundCurrency(readNonNegative(raw.chickenBank)),
    barnBuilt: raw.barnBuilt === true,
    barnBank: roundCurrency(readNonNegative(raw.barnBank)),
    scythe: raw.scythe === true,
    bakery: raw.bakery === true,
    bakeryBank: roundCurrency(readNonNegative(raw.bakeryBank)),
    coldCellar: raw.coldCellar === true,
    // The silo is pre-built at level 1 on the current map.
    silo: {
      built: true,
      wheat: Math.min(
        readNonNegative(siloRaw.wheat),
        getSiloCapacity(siloLevel),
      ),
      level: siloLevel,
      bank: roundCurrency(readNonNegative(siloRaw.bank)),
    },
    dairy: {
      built: dairyRaw.built === true,
      cows: clampInt(dairyRaw.cows, 0, buildingsConfig.dairy.maxCows),
      milk: Math.min(
        readNonNegative(dairyRaw.milk),
        getMilkStorageCapacity(storageFlags),
      ),
      level: clampInt(dairyRaw.level, 1, buildingsConfig.dairy.maxLevel),
      bank: roundCurrency(readNonNegative(dairyRaw.bank)),
      fillTimer: readNonNegative(dairyRaw.fillTimer),
    },
    wellBuilt: raw.wellBuilt === true,
    dogHouseBuilt: raw.dogHouseBuilt === true,
    dogBought: raw.dogBought === true,
    pierBuilt: raw.pierBuilt === true,
    pondDuck: raw.pondDuck === true,
    pondFish: raw.pondFish === true,
    ...storageFlags,
    trash: {
      level: trashLevel,
      units: clampInt(trashRaw.units, 0, getTrashCapacity(trashUpgradeLevel)),
    },
    wheatField: readWheatField(),
  };
}

export function readPondFeed(raw: unknown): PondFeedState {
  if (!isRecord(raw)) {
    return { elapsed: 0, cooldown: 0 };
  }
  return {
    elapsed: readNonNegative(raw.elapsed),
    cooldown: Math.min(
      readNonNegative(raw.cooldown),
      farmConfig.pond.feedCooldownSeconds,
    ),
  };
}

export function reseedCustomers(customers: CustomerState[]): CustomerState[] {
  let queuedIndex = 0;
  return customers.map((customer) => {
    if (customer.phase === 'leaving') {
      return {
        ...customer,
        x: FARM_LAYOUT.market.x,
        z: FARM_LAYOUT.market.z + 1,
        facing: Math.PI,
      };
    }
    const slot = getQueueSlot(queuedIndex);
    queuedIndex += 1;
    return {
      ...customer,
      phase: 'waiting',
      x: slot.x,
      z: slot.z,
      facing: Math.PI,
    };
  });
}

export function seedEmployeesForGrid(
  saved: Record<AutomationId, EmployeeState>,
  fallback: Record<AutomationId, EmployeeState>,
): Record<AutomationId, EmployeeState> {
  const seeded = {} as Record<AutomationId, EmployeeState>;
  for (const id of EMPLOYEE_IDS) {
    const current = saved[id] ?? fallback[id];
    const home = fallback[id];
    seeded[id] = {
      ...current,
      x: home.x,
      z: home.z,
      facing: 0,
      goal: 'idle',
      targetCoop: 0,
      rottenSource: null,
      destination: null,
      path: [],
      wheatTarget: -1,
      timer: 0,
      routeRetryTimer: 0,
      stuckTimer: 0,
      stuckX: home.x,
      stuckZ: home.z,
      roaming: false,
      wandering: false,
      fleeTimer: 0,
    };
  }
  return seeded;
}
