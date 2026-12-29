import { simulationConfig } from '#/config';
import {
  distanceBetween,
  getEmployeeCarryCapacity,
} from '#/game/derived-stats';
import { getCoopFrontPoint } from '#/game/layout/positions';
import {
  employeeCarriedTotal,
  employeeSpeed,
  hasReached,
  idle,
  isHeadingTo,
  kitchenPoint,
  moveAlongPath,
  setDestination,
  setEmployeeGoal,
  standPoint,
  trashPoint,
  waitForPause,
} from '#/game/sim/sim-employees';
import type {
  EmployeeState,
  GameState,
  ProductId,
  RottenSource,
  SimulationEvent,
  Vec2,
} from '#/game/types';

const SPOILED_GOODS: readonly {
  product: ProductId;
  field:
    | 'flourRotten'
    | 'breadRotten'
    | 'milkRotten'
    | 'cheeseRotten'
    | 'butterRotten';
}[] = [
  { product: 'flour', field: 'flourRotten' },
  { product: 'bread', field: 'breadRotten' },
  { product: 'milk', field: 'milkRotten' },
  { product: 'cheese', field: 'cheeseRotten' },
  { product: 'butter', field: 'butterRotten' },
];

type SpoiledStock = Partial<
  Record<
    | 'flourRotten'
    | 'breadRotten'
    | 'milkRotten'
    | 'cheeseRotten'
    | 'butterRotten',
    number
  >
>;

function spoiledGoodsTotal(stock: SpoiledStock): number {
  return SPOILED_GOODS.reduce(
    (total, entry) => total + Math.floor(stock[entry.field] ?? 0),
    0,
  );
}

function eggsRottenTotal(stock: {
  rawRotten: number;
  cookedRotten: number;
}): number {
  return Math.floor(stock.rawRotten + stock.cookedRotten);
}

function kitchenRottenTotal(state: GameState): number {
  return eggsRottenTotal(state.kitchen) + spoiledGoodsTotal(state.kitchen);
}

function standRottenTotal(state: GameState): number {
  const stand = state.market.stand;
  return eggsRottenTotal(stand) + spoiledGoodsTotal(stand);
}

function rottenAvailableAt(coop: { rotten: number } | undefined): number {
  return coop ? Math.floor(coop.rotten) : 0;
}

function nearestRottenSource(
  state: GameState,
  employee: EmployeeState,
): RottenSource | null {
  let best: RottenSource | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  const consider = (source: RottenSource, point: Vec2, count: number) => {
    if (count <= 0) {
      return;
    }
    const distance = distanceBetween(employee, point);
    if (distance < bestDistance) {
      best = source;
      bestDistance = distance;
    }
  };
  for (const coop of state.coops) {
    if (coop.unlocked && rottenAvailableAt(coop) > 0) {
      consider('coop', getCoopFrontPoint(coop), rottenAvailableAt(coop));
    }
  }
  if (state.buildings.barnBuilt) {
    consider('kitchen', kitchenPoint(), kitchenRottenTotal(state));
  }
  consider('stand', standPoint(), standRottenTotal(state));
  return best;
}

function pickNearestRottenCoop(
  state: GameState,
  employee: EmployeeState,
): number {
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  state.coops.forEach((coop, index) => {
    if (!coop.unlocked || rottenAvailableAt(coop) <= 0) {
      return;
    }
    const distance = distanceBetween(employee, coop);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

function sourcePointForRotten(
  state: GameState,
  employee: EmployeeState,
): Vec2 | null {
  if (employee.rottenSource === 'kitchen') {
    return kitchenPoint();
  }
  if (employee.rottenSource === 'stand') {
    return standPoint();
  }
  if (employee.rottenSource === 'coop') {
    const coop = state.coops[employee.targetCoop];
    return coop ? getCoopFrontPoint(coop) : null;
  }
  return null;
}

function addCarriedSpecialty(
  employee: EmployeeState,
  product: ProductId,
  count: number,
): void {
  const existing = employee.carriedSpecialty.find(
    (item) => item.product === product,
  );
  if (existing) {
    existing.count += count;
    return;
  }
  employee.carriedSpecialty.push({ product, count });
}

interface PickupResult {
  eggs: number;
  goods: { product: ProductId; count: number }[];
}

function pickUpKitchenRotten(
  state: GameState,
  employee: EmployeeState,
  space: number,
): PickupResult {
  let remaining = space;
  let eggs = 0;
  const goods: { product: ProductId; count: number }[] = [];
  const kitchen = state.kitchen;
  const raw = Math.min(remaining, Math.floor(kitchen.rawRotten));
  kitchen.rawRotten -= raw;
  remaining -= raw;
  eggs += raw;
  const cooked = Math.min(remaining, Math.floor(kitchen.cookedRotten));
  kitchen.cookedRotten -= cooked;
  remaining -= cooked;
  eggs += cooked;
  for (const entry of SPOILED_GOODS) {
    if (remaining <= 0) {
      break;
    }
    const available = Math.floor(kitchen[entry.field]);
    const take = Math.min(remaining, available);
    if (take <= 0) {
      continue;
    }
    kitchen[entry.field] -= take;
    remaining -= take;
    goods.push({ product: entry.product, count: take });
    addCarriedSpecialty(employee, entry.product, take);
  }
  return { eggs, goods };
}

function pickUpStandRotten(
  state: GameState,
  employee: EmployeeState,
  space: number,
): PickupResult {
  let remaining = space;
  let eggs = 0;
  const goods: { product: ProductId; count: number }[] = [];
  const stand = state.market.stand;
  const raw = Math.min(remaining, Math.floor(stand.rawRotten));
  stand.rawRotten -= raw;
  remaining -= raw;
  eggs += raw;
  const cooked = Math.min(remaining, Math.floor(stand.cookedRotten));
  stand.cookedRotten -= cooked;
  remaining -= cooked;
  eggs += cooked;
  for (const entry of SPOILED_GOODS) {
    if (entry.product === 'flour') {
      continue;
    }
    if (remaining <= 0) {
      break;
    }
    const field = entry.field as
      | 'breadRotten'
      | 'milkRotten'
      | 'cheeseRotten'
      | 'butterRotten';
    const available = Math.floor(stand[field]);
    const take = Math.min(remaining, available);
    if (take <= 0) {
      continue;
    }
    stand[field] -= take;
    remaining -= take;
    goods.push({ product: entry.product, count: take });
    addCarriedSpecialty(employee, entry.product, take);
  }
  return { eggs, goods };
}

function pickUpRottenGoodsAtSource(
  state: GameState,
  employee: EmployeeState,
): PickupResult {
  const capacity = getEmployeeCarryCapacity(state.upgrades, employee.id);
  const space = Math.floor(
    Math.max(0, capacity - employeeCarriedTotal(employee)),
  );
  if (space <= 0) {
    return { eggs: 0, goods: [] };
  }
  if (employee.rottenSource === 'kitchen') {
    return pickUpKitchenRotten(state, employee, space);
  }
  if (employee.rottenSource === 'stand') {
    return pickUpStandRotten(state, employee, space);
  }
  if (employee.rottenSource === 'coop') {
    const coop = state.coops[employee.targetCoop];
    if (!coop) {
      return { eggs: 0, goods: [] };
    }
    const take = Math.min(space, Math.floor(coop.rotten));
    coop.rotten -= take;
    return { eggs: take, goods: [] };
  }
  return { eggs: 0, goods: [] };
}

function emitPickupEvent(
  employee: EmployeeState,
  from: Vec2 | null,
  result: PickupResult,
  events: SimulationEvent[],
): void {
  if (!from) {
    return;
  }
  if (result.eggs > 0) {
    events.push({
      type: 'egg-transfer',
      from,
      to: { x: employee.x, z: employee.z },
      toTarget: 'employee',
      count: result.eggs,
      cooked: false,
      product: 'rawEgg',
    });
  }
  for (const item of result.goods) {
    events.push({
      type: 'egg-transfer',
      from,
      to: { x: employee.x, z: employee.z },
      toTarget: 'employee',
      count: item.count,
      cooked: true,
      product: item.product,
    });
  }
}

function pickUpRottenEggs(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const from = sourcePointForRotten(state, employee);
  const result = pickUpRottenGoodsAtSource(state, employee);
  if (result.eggs <= 0 && result.goods.length === 0) {
    return;
  }
  employee.carriedRotten += result.eggs;
  emitPickupEvent(employee, from, result, events);
}

function dumpRottenAtTrash(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const trashedEggs = Math.floor(employee.carriedRotten);
  if (trashedEggs > 0) {
    employee.carriedRotten -= trashedEggs;
    state.stats.eggsTrashed += trashedEggs;
    events.push({
      type: 'egg-transfer',
      from: { x: employee.x, z: employee.z },
      to: trashPoint(),
      toTarget: 'trash',
      count: trashedEggs,
      cooked: false,
      product: 'rawEgg',
    });
  }
  for (const item of employee.carriedSpecialty) {
    const count = Math.floor(item.count);
    if (count <= 0) {
      continue;
    }
    state.stats.goodsTrashed += count;
    events.push({
      type: 'egg-transfer',
      from: { x: employee.x, z: employee.z },
      to: trashPoint(),
      toTarget: 'trash',
      count,
      cooked: true,
      product: item.product,
    });
  }
  employee.carriedSpecialty = [];
}

function stepTrashCollecting(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  const sourcePoint = sourcePointForRotten(state, employee);
  if (!sourcePoint) {
    idle(employee);
    employee.rottenSource = null;
    return;
  }
  if (!hasReached(employee, sourcePoint)) {
    if (!isHeadingTo(employee, sourcePoint)) {
      setDestination(employee, sourcePoint, state);
    }
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  pickUpRottenEggs(state, employee, events);
  employee.rottenSource = null;
  setEmployeeGoal(employee, hasTrashLoad(employee) ? 'deliver-trash' : 'idle');
  employee.timer = simulationConfig.employees.actionPauseSeconds;
}

function stepTrashDelivering(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  const trash = trashPoint();
  if (!hasReached(employee, trash)) {
    if (!isHeadingTo(employee, trash)) {
      setDestination(employee, trash, state);
    }
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  dumpRottenAtTrash(state, employee, events);
  idle(employee);
}

function startTrashGoal(
  state: GameState,
  employee: EmployeeState,
  _dt: number,
): void {
  const source = nearestRottenSource(state, employee);
  if (!source) {
    return;
  }
  setEmployeeGoal(employee, 'collect-rotten');
  employee.rottenSource = source;
  if (source === 'coop') {
    employee.targetCoop = pickNearestRottenCoop(state, employee);
  }
  const point = sourcePointForRotten(state, employee);
  if (point) {
    setDestination(employee, point, state);
  }
}

function hasTrashLoad(employee: EmployeeState): boolean {
  return (
    Math.floor(employee.carriedRotten) > 0 ||
    employee.carriedSpecialty.some((item) => item.count > 0)
  );
}

export function stepTrashCollector(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (employee.goal === 'deliver-trash') {
    stepTrashDelivering(state, employee, dt, events);
    return;
  }
  if (employee.goal === 'collect-rotten') {
    stepTrashCollecting(state, employee, dt, events);
    return;
  }
  if (hasTrashLoad(employee)) {
    setEmployeeGoal(employee, 'deliver-trash');
    employee.timer = 0;
    setDestination(employee, trashPoint(), state);
    stepTrashDelivering(state, employee, dt, events);
    return;
  }
  startTrashGoal(state, employee, dt);
}
