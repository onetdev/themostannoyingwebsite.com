import { simulationConfig } from '#/config';
import { getDerivedStats } from '#/game/derived-stats';
import {
  addStandProduct,
  getKitchenProduct,
  getStandRottenTotal,
  getStandTotal,
} from '#/game/economy/goods';
import {
  employeeSpace,
  employeeSpeed,
  hasReached,
  idle,
  isHeadingTo,
  kitchenPoint,
  moveAlongPath,
  setDestination,
  setEmployeeGoal,
  standPoint,
  waitForPause,
} from '#/game/sim/sim-employees';
import { sellStandToCustomer } from '#/game/sim/sim-sales';
import type {
  EmployeeState,
  GameState,
  ProductId,
  SimulationEvent,
  Vec2,
} from '#/game/types';

const RUNNER_SPECIALTY_PRODUCTS: readonly ProductId[] = [
  'bread',
  'milk',
  'cheese',
  'butter',
];

const RUNNER_PICKUP_ORDER: readonly ProductId[] = [
  'cookedEgg',
  'bread',
  'cheese',
  'butter',
  'milk',
  'rawEgg',
];

const RUNNER_SOURCE_PRODUCTS: readonly ProductId[] = [
  'cookedEgg',
  'bread',
  'milk',
  'cheese',
  'butter',
  'rawEgg',
];

function isSpecialtyProduct(product: ProductId): boolean {
  return RUNNER_SPECIALTY_PRODUCTS.includes(product);
}

function standCapacityRoom(state: GameState): number {
  const derived = getDerivedStats(state.upgrades);
  const stand = state.market.stand;
  return Math.max(
    0,
    derived.queueStandCapacity -
      getStandTotal(stand) -
      getStandRottenTotal(stand),
  );
}

function depositSpecialtyAtStand(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
  space: number,
): number {
  let remainingSpace = space;
  let deposited = 0;
  const stand = state.market.stand;
  const carried: { product: ProductId; count: number }[] = [];
  for (const item of employee.carriedSpecialty) {
    const take = Math.min(Math.floor(item.count), remainingSpace);
    if (take > 0) {
      remainingSpace -= take;
      deposited += take;
      addStandProduct(stand, item.product, take);
      events.push({
        type: 'egg-transfer',
        from: { x: employee.x, z: employee.z },
        to: standPoint(),
        toTarget: 'stand',
        count: take,
        cooked: true,
        product: item.product,
      });
    }
    const left = Math.floor(item.count) - take;
    if (left > 0) {
      carried.push({ product: item.product, count: left });
    }
  }
  employee.carriedSpecialty = carried;
  return deposited;
}

function depositEggsAtStand(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  let remainingSpace = standCapacityRoom(state);
  const specialtyDeposited = depositSpecialtyAtStand(
    state,
    employee,
    events,
    remainingSpace,
  );
  remainingSpace -= specialtyDeposited;
  const raw = Math.min(Math.floor(employee.carriedRaw), remainingSpace);
  if (raw > 0) {
    remainingSpace -= raw;
    employee.carriedRaw -= raw;
    addStandProduct(state.market.stand, 'rawEgg', raw);
    events.push({
      type: 'egg-transfer',
      from: { x: employee.x, z: employee.z },
      to: standPoint(),
      toTarget: 'stand',
      count: raw,
      cooked: false,
      product: 'rawEgg',
    });
  }
  const cooked = Math.min(Math.floor(employee.carriedCooked), remainingSpace);
  if (cooked > 0) {
    employee.carriedCooked -= cooked;
    addStandProduct(state.market.stand, 'cookedEgg', cooked);
    events.push({
      type: 'egg-transfer',
      from: { x: employee.x, z: employee.z },
      to: standPoint(),
      toTarget: 'stand',
      count: cooked,
      cooked: true,
      product: 'cookedEgg',
    });
  }
}

interface RunnerItem {
  product: ProductId;
  count: number;
}

function runnerSourceItems(state: GameState): RunnerItem[] {
  if (!state.buildings.barnBuilt) {
    return [];
  }
  const items: RunnerItem[] = [];
  for (const product of RUNNER_SOURCE_PRODUCTS) {
    const count = Math.floor(getKitchenProduct(state.kitchen, product));
    if (count > 0) {
      items.push({ product, count });
    }
  }
  return items;
}

function runnerHasSource(state: GameState): boolean {
  return runnerSourceItems(state).length > 0;
}

function addSpecialtyCarry(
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

function takeProductFromKitchen(
  state: GameState,
  employee: EmployeeState,
  product: ProductId,
  take: number,
): void {
  if (product === 'cookedEgg') {
    state.kitchen.cooked -= take;
    employee.carriedCooked += take;
    return;
  }
  if (product === 'rawEgg') {
    state.kitchen.raw -= take;
    employee.carriedRaw += take;
    return;
  }
  if (isSpecialtyProduct(product)) {
    const key = product as 'bread' | 'milk' | 'cheese' | 'butter';
    state.kitchen[key] -= take;
    addSpecialtyCarry(employee, product, take);
  }
}

function takeFromSource(state: GameState, employee: EmployeeState): number {
  let space = Math.floor(employeeSpace(state, employee));
  let picked = 0;
  for (const product of RUNNER_PICKUP_ORDER) {
    if (space <= 0) {
      break;
    }
    const available = Math.floor(getKitchenProduct(state.kitchen, product));
    const take = Math.min(available, space);
    if (take <= 0) {
      continue;
    }
    takeProductFromKitchen(state, employee, product, take);
    picked += take;
    space -= take;
  }
  return picked;
}

function moveRunnerToSource(
  state: GameState,
  employee: EmployeeState,
  sourcePoint: Vec2,
  dt: number,
): void {
  if (
    hasReached(employee, sourcePoint, simulationConfig.employees.pickupRadius)
  ) {
    return;
  }
  if (!isHeadingTo(employee, sourcePoint)) {
    setDestination(employee, sourcePoint, state);
  }
  moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
}

function pickUpRunnerLoad(
  state: GameState,
  employee: EmployeeState,
  sourcePoint: Vec2,
  events: SimulationEvent[],
): void {
  const picked = takeFromSource(state, employee);
  if (picked > 0) {
    events.push({
      type: 'egg-transfer',
      from: sourcePoint,
      to: { x: employee.x, z: employee.z },
      toTarget: 'employee',
      count: picked,
      cooked: employee.carriedCooked > 0 && employee.carriedRaw === 0,
    });
  }
  setEmployeeGoal(employee, 'deliver-stand');
  setDestination(employee, standPoint(), state);
}

function runnerDeliverAtStand(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (!hasReached(employee, standPoint())) {
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  depositEggsAtStand(state, employee, events);
  const front = state.market.customers.find(
    (customer) =>
      customer.phase === 'waiting' &&
      customer.order.some((line) => line.remaining > 0),
  );
  if (front && getStandTotal(state.market.stand) > 0) {
    sellStandToCustomer(state, events);
  }
  if (hasRunnerLoad(employee)) {
    // Stand is full: wait in place and retry the deposit after a pause.
    employee.timer = simulationConfig.employees.actionPauseSeconds;
    return;
  }
  idle(employee);
}

function hasRunnerLoad(employee: EmployeeState): boolean {
  return (
    employee.carriedRaw +
      employee.carriedCooked +
      employee.carriedSpecialty.reduce((total, item) => total + item.count, 0) >
    0
  );
}

export function stepRunner(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (!state.buildings.barnBuilt) {
    return;
  }
  const hasLoad = hasRunnerLoad(employee);

  if (employee.goal === 'deliver-stand') {
    runnerDeliverAtStand(state, employee, dt, events);
    return;
  }
  if (hasLoad) {
    setEmployeeGoal(employee, 'deliver-stand');
    employee.timer = 0;
    setDestination(employee, standPoint(), state);
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return;
  }
  const sourcePoint = runnerHasSource(state) ? kitchenPoint() : null;
  if (!sourcePoint) {
    return;
  }
  if (
    !hasReached(employee, sourcePoint, simulationConfig.employees.pickupRadius)
  ) {
    moveRunnerToSource(state, employee, sourcePoint, dt);
    return;
  }
  pickUpRunnerLoad(state, employee, sourcePoint, events);
}
