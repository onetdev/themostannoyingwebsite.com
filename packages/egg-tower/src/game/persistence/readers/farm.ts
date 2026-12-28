import {
  AUTOMATION_ORDER,
  type AutomationId,
  BREAD_CAPACITY,
  DAIRY_MAX_LEVEL,
  DAIRY_PRODUCT_CAPACITY,
  EGG_ROT_SECONDS,
  FARM_LAYOUT,
  FLOUR_CAPACITY,
  type getDerivedStats,
  getEmployeeCarryCapacity,
  getMilkStorageCapacity,
  getQueueSlot,
  getSiloCapacity,
  getTrashCapacity,
  getWheatClumpPositions,
  MAX_COWS,
  POND_FEED_COOLDOWN_SECONDS,
  SILO_MAX_LEVEL,
  TRASH_MAX_LEVEL,
} from '#/game/config';
import { roundCurrency } from '#/game/economy';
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
import { clampInt, isRecord, readNonNegative } from './values';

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
      EGG_ROT_SECONDS,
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
    rawRotTimer: Math.min(readNonNegative(raw.rawRotTimer), EGG_ROT_SECONDS),
    cookedRotTimer: Math.min(
      readNonNegative(raw.cookedRotTimer),
      EGG_ROT_SECONDS,
    ),
    flour: Math.min(Math.floor(readNonNegative(raw.flour)), FLOUR_CAPACITY),
    flourRotten: Math.min(
      Math.floor(readNonNegative(raw.flourRotten)),
      FLOUR_CAPACITY,
    ),
    bread: Math.min(Math.floor(readNonNegative(raw.bread)), BREAD_CAPACITY),
    milk: Math.min(
      Math.floor(readNonNegative(raw.milk)),
      DAIRY_PRODUCT_CAPACITY,
    ),
    milkRotten: Math.min(
      Math.floor(readNonNegative(raw.milkRotten)),
      DAIRY_PRODUCT_CAPACITY,
    ),
    cheese: Math.min(
      Math.floor(readNonNegative(raw.cheese)),
      DAIRY_PRODUCT_CAPACITY,
    ),
    butter: Math.min(
      Math.floor(readNonNegative(raw.butter)),
      DAIRY_PRODUCT_CAPACITY,
    ),
    breadRotten: Math.min(
      Math.floor(readNonNegative(raw.breadRotten)),
      BREAD_CAPACITY,
    ),
    cheeseRotten: Math.min(
      Math.floor(readNonNegative(raw.cheeseRotten)),
      DAIRY_PRODUCT_CAPACITY,
    ),
    butterRotten: Math.min(
      Math.floor(readNonNegative(raw.butterRotten)),
      DAIRY_PRODUCT_CAPACITY,
    ),
    bakeTimer: readNonNegative(raw.bakeTimer),
    churnTimer: readNonNegative(raw.churnTimer),
    millTimer: readNonNegative(raw.millTimer),
    flourRotTimer: Math.min(
      readNonNegative(raw.flourRotTimer),
      EGG_ROT_SECONDS,
    ),
    breadRotTimer: Math.min(
      readNonNegative(raw.breadRotTimer),
      EGG_ROT_SECONDS,
    ),
    milkRotTimer: Math.min(readNonNegative(raw.milkRotTimer), EGG_ROT_SECONDS),
    cheeseRotTimer: Math.min(
      readNonNegative(raw.cheeseRotTimer),
      EGG_ROT_SECONDS,
    ),
    butterRotTimer: Math.min(
      readNonNegative(raw.butterRotTimer),
      EGG_ROT_SECONDS,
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
  const siloLevel = clampInt(siloRaw.level, 1, SILO_MAX_LEVEL);
  const trashLevel = clampInt(trashRaw.level, 1, TRASH_MAX_LEVEL);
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
      cows: clampInt(dairyRaw.cows, 0, MAX_COWS),
      milk: Math.min(
        readNonNegative(dairyRaw.milk),
        getMilkStorageCapacity(storageFlags),
      ),
      level: clampInt(dairyRaw.level, 1, DAIRY_MAX_LEVEL),
      bank: roundCurrency(readNonNegative(dairyRaw.bank)),
      fillTimer: readNonNegative(dairyRaw.fillTimer),
    },
    wellBuilt: raw.wellBuilt === true,
    dogHouseBuilt: raw.dogHouseBuilt === true,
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
      POND_FEED_COOLDOWN_SECONDS,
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
    };
  }
  return seeded;
}
