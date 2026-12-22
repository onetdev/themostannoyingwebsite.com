import {
  distanceBetween,
  getDerivedStats,
  getEmployeeCarryCapacity,
} from '../../config';
import {
  addStandProduct,
  getKitchenProduct,
  getStandTotal,
} from '../../economy/goods';
import type {
  EmployeeState,
  GameState,
  ProductId,
  SimulationEvent,
  Vec2,
} from '../../types';
import {
  ACTION_PAUSE,
  employeeSpeed,
  hasArrived,
  idle,
  isHeadingTo,
  kitchenPoint,
  moveAlongPath,
  PICKUP_RADIUS,
  setDestination,
  standPoint,
  waitForPause,
} from '../sim-employees';
import { sellStandToCustomer } from '../sim-sales';

function depositEggsAtStand(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const derived = getDerivedStats(state.upgrades);
  const stand = state.market.stand;
  const space = Math.max(
    0,
    derived.queueStandCapacity -
      getStandTotal(stand) -
      stand.rawRotten -
      stand.cookedRotten -
      stand.breadRotten -
      stand.milkRotten -
      stand.cheeseRotten -
      stand.butterRotten,
  );
  let remainingSpace = space;
  for (const item of employee.carriedSpecialty) {
    const take = Math.min(item.count, remainingSpace);
    if (take <= 0) {
      continue;
    }
    item.count -= take;
    remainingSpace -= take;
    if (item.product === 'bread') {
      stand.bread += take;
    } else if (item.product === 'milk') {
      stand.milk += take;
    } else if (item.product === 'cheese') {
      stand.cheese += take;
    } else if (item.product === 'butter') {
      stand.butter += take;
    }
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
  employee.carriedSpecialty = employee.carriedSpecialty.filter(
    (item) => item.count > 0,
  );
  const raw = Math.min(employee.carriedRaw, remainingSpace);
  if (raw > 0) {
    remainingSpace -= raw;
    employee.carriedRaw -= raw;
    addStandProduct(stand, 'rawEgg', raw);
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
  const cooked = Math.min(employee.carriedCooked, remainingSpace);
  if (cooked > 0) {
    employee.carriedCooked -= cooked;
    addStandProduct(stand, 'cookedEgg', cooked);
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
  const products: ProductId[] = [
    'cookedEgg',
    'bread',
    'milk',
    'cheese',
    'butter',
  ];
  for (const product of products) {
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

function takeFromSource(state: GameState, employee: EmployeeState): number {
  const capacity = getEmployeeCarryCapacity(state.upgrades, employee.id);
  const specialtyCarried = employee.carriedSpecialty.reduce(
    (total, item) => total + item.count,
    0,
  );
  let space =
    capacity -
    (employee.carriedRaw + employee.carriedCooked + specialtyCarried);
  let picked = 0;
  const order: ProductId[] = ['cookedEgg', 'bread', 'milk', 'cheese', 'butter'];
  for (const product of order) {
    if (space <= 0) {
      break;
    }
    const available = Math.floor(getKitchenProduct(state.kitchen, product));
    const take = Math.min(available, space);
    if (take <= 0) {
      continue;
    }
    if (product === 'cookedEgg') {
      state.kitchen.cooked -= take;
      employee.carriedCooked += take;
    } else if (product === 'bread') {
      state.kitchen.bread -= take;
      employee.carriedSpecialty.push({ product, count: take });
    } else if (product === 'milk') {
      state.kitchen.milk -= take;
      employee.carriedSpecialty.push({ product, count: take });
    } else if (product === 'cheese') {
      state.kitchen.cheese -= take;
      employee.carriedSpecialty.push({ product, count: take });
    } else if (product === 'butter') {
      state.kitchen.butter -= take;
      employee.carriedSpecialty.push({ product, count: take });
    }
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
  if (distanceBetween(employee, sourcePoint) <= PICKUP_RADIUS) {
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
  employee.goal = 'deliver-stand';
  setDestination(employee, standPoint(), state);
}

function runnerDeliverAtStand(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (!hasArrived(employee)) {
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
    employee.timer = ACTION_PAUSE;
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
    employee.goal = 'deliver-stand';
    employee.timer = 0;
    setDestination(employee, standPoint(), state);
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return;
  }
  const sourcePoint = runnerHasSource(state) ? kitchenPoint() : null;
  if (!sourcePoint) {
    return;
  }
  if (distanceBetween(employee, sourcePoint) > PICKUP_RADIUS) {
    moveRunnerToSource(state, employee, sourcePoint, dt);
    return;
  }
  pickUpRunnerLoad(state, employee, sourcePoint, events);
}
