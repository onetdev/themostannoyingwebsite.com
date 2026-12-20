import { getActiveObstacles } from './collision';
import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  type AutomationId,
  CORN_PER_CUT,
  DAIRY_PRODUCT_CAPACITY,
  distanceBetween,
  FARM_LAYOUT,
  getBarnPoint,
  getBarnSiloPoint,
  getCoopEggCapacity,
  getCoopFrontPoint,
  getDairyCapacity,
  getDairyGatePoint,
  getDerivedStats,
  getEmployeeCarryCapacity,
  getSiloCapacity,
  getTrashPoint,
  HARVESTER_SPEED_MULTIPLIER,
  STATION_POINTS,
} from './config';
import { addStandProduct, getKitchenProduct, getStandTotal } from './goods';
import { planDirtPath } from './path-network';
import { stepRot } from './rot';
import { sellStandToCustomer } from './sim-sales';
import type {
  EmployeeState,
  GameState,
  ProductId,
  RottenSource,
  SimulationEvent,
  Vec2,
} from './types';

const ARRIVE_DISTANCE = 0.12;
const PICKUP_RADIUS = 0.2;
const ACTION_PAUSE = 0.25;
const PATH_CLEARANCE = 0.45;
const WAYPOINT_EPSILON = 0.05;
const MAX_PATH_STEPS = 8;

export function createEmployees(): Record<AutomationId, EmployeeState> {
  const create = (id: AutomationId): EmployeeState => {
    const { home } = AUTOMATION_DEFINITIONS[id];
    return {
      id,
      x: home.x,
      z: home.z,
      facing: 0,
      goal: 'idle',
      targetCoop: 0,
      rottenSource: null,
      path: [],
      carriedRaw: 0,
      carriedCooked: 0,
      carriedRotten: 0,
      carriedRotTimer: 0,
      carriedCorn: 0,
      carriedMilk: 0,
      carriedSpecialty: [],
      cornTarget: -1,
      timer: 0,
    };
  };
  return {
    autoCollector: create('autoCollector'),
    autoCook: create('autoCook'),
    marketRunner: create('marketRunner'),
    autoTrash: create('autoTrash'),
    farmhand: create('farmhand'),
    harvester: create('harvester'),
  };
}

function resetEmployee(employee: EmployeeState): EmployeeState {
  const definition = AUTOMATION_DEFINITIONS[employee.id];
  return {
    ...employee,
    x: definition.home.x,
    z: definition.home.z,
    facing: 0,
    goal: 'idle',
    targetCoop: 0,
    rottenSource: null,
    path: [],
    carriedRaw: 0,
    carriedCooked: 0,
    carriedRotten: 0,
    carriedRotTimer: 0,
    carriedCorn: 0,
    carriedMilk: 0,
    carriedSpecialty: [],
    cornTarget: -1,
    timer: 0,
  };
}

function specialtyCarriedTotal(employee: EmployeeState): number {
  return employee.carriedSpecialty.reduce(
    (total, item) => total + item.count,
    0,
  );
}

function employeeCarriedTotal(employee: EmployeeState): number {
  return (
    employee.carriedRaw +
    employee.carriedCooked +
    employee.carriedRotten +
    employee.carriedCorn +
    employee.carriedMilk +
    specialtyCarriedTotal(employee)
  );
}

/**
 * Fires a hired employee with no refund. Carried fresh eggs are returned to
 * their nearest source stock (any overflow is discarded), carried corn/milk
 * goes back to the silo/dairy, and carried rotten eggs go to the trash.
 */
export function fireEmployee(state: GameState, id: AutomationId): GameState {
  if (!state.automation[id]) {
    return state;
  }
  const employee = state.employees[id];
  let trashed = 0;
  let nextCoops = state.coops;
  let nextKitchen = state.kitchen;
  let nextBuildings = state.buildings;
  if (employee) {
    trashed += Math.floor(employee.carriedRotten);
    const derived = getDerivedStats(state.upgrades);
    if (id === 'autoCollector') {
      const coopIndex = state.coops.findIndex((entry) => entry.unlocked);
      const coop = state.coops[coopIndex];
      if (coop) {
        const room = Math.max(
          0,
          getCoopEggCapacity(coop.storageLevel) - coop.eggs - coop.rotten,
        );
        const returned = Math.min(
          room,
          Math.floor(employee.carriedRaw + employee.carriedCooked),
        );
        trashed +=
          Math.floor(employee.carriedRaw + employee.carriedCooked) - returned;
        nextCoops = state.coops.map((entry, index) =>
          index === coopIndex
            ? { ...entry, eggs: entry.eggs + returned }
            : entry,
        );
      } else {
        trashed += Math.floor(employee.carriedRaw + employee.carriedCooked);
      }
    } else if (id === 'farmhand' || id === 'harvester') {
      // Corn/milk go back to their source buildings, eggs to the barn.
      const returnCorn = Math.floor(employee.carriedCorn);
      const siloRoom = Math.max(
        0,
        getSiloCapacity(state.buildings.silo.level) - state.buildings.silo.corn,
      );
      const cornReturned = Math.min(siloRoom, returnCorn);
      trashed += returnCorn - cornReturned;
      const returnMilk = Math.floor(employee.carriedMilk);
      const dairyRoom = Math.max(
        0,
        getDairyCapacity(state.buildings.dairy.level) -
          state.buildings.dairy.milk,
      );
      const milkReturned = Math.min(dairyRoom, returnMilk);
      trashed += returnMilk - milkReturned;
      nextBuildings = {
        ...state.buildings,
        silo: {
          ...state.buildings.silo,
          corn: state.buildings.silo.corn + cornReturned,
        },
        dairy: {
          ...state.buildings.dairy,
          milk: state.buildings.dairy.milk + milkReturned,
        },
      };
    } else {
      const raw = Math.floor(employee.carriedRaw);
      const cooked = Math.floor(employee.carriedCooked);
      const rawRoom = Math.max(
        0,
        derived.kitchenRawCapacity -
          state.kitchen.raw -
          state.kitchen.rawRotten,
      );
      const cookedRoom = Math.max(
        0,
        derived.kitchenCookedCapacity -
          state.kitchen.cooked -
          state.kitchen.cookedRotten,
      );
      const returnedRaw = Math.min(rawRoom, raw);
      const returnedCooked = Math.min(cookedRoom, cooked);
      trashed += raw - returnedRaw + (cooked - returnedCooked);
      nextKitchen = {
        ...state.kitchen,
        raw: state.kitchen.raw + returnedRaw,
        cooked: state.kitchen.cooked + returnedCooked,
      };
      for (const item of employee.carriedSpecialty) {
        const count = Math.floor(item.count);
        if (count <= 0) continue;
        if (item.product === 'cornbread') {
          nextKitchen = {
            ...nextKitchen,
            cornbread: nextKitchen.cornbread + count,
          };
        } else if (item.product === 'cheese') {
          nextKitchen = { ...nextKitchen, cheese: nextKitchen.cheese + count };
        } else if (item.product === 'butter') {
          nextKitchen = { ...nextKitchen, butter: nextKitchen.butter + count };
        }
      }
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
      eggsTrashed: state.stats.eggsTrashed + trashed,
    },
  };
}

export function updateEmployeeCarryRot(
  employee: EmployeeState,
  dt: number,
  rotMultiplier = 1,
): number {
  const result = stepRot(
    employee.carriedRaw + employee.carriedCooked,
    employee.carriedRotten,
    employee.carriedRotTimer,
    dt * rotMultiplier,
  );
  if (result.rotted <= 0) {
    employee.carriedRotTimer = result.timer;
    return 0;
  }
  let spoil = result.rotted;
  const rawSpoil = Math.min(employee.carriedRaw, spoil);
  employee.carriedRaw -= rawSpoil;
  spoil -= rawSpoil;
  if (spoil > 0) {
    employee.carriedCooked = Math.max(0, employee.carriedCooked - spoil);
  }
  employee.carriedRotten += result.rotted;
  employee.carriedRotTimer = result.timer;
  return result.rotted;
}

function employeeSpeed(state: GameState, id?: AutomationId): number {
  const base = getDerivedStats(state.upgrades).employeeSpeed;
  return id === 'harvester' ? base * HARVESTER_SPEED_MULTIPLIER : base;
}

function kitchenPoint(): Vec2 {
  return getBarnPoint();
}

function trashPoint(): Vec2 {
  return getTrashPoint();
}

function standPoint(): Vec2 {
  return STATION_POINTS.stand;
}

function siloPoint(): Vec2 {
  return getBarnSiloPoint();
}

function dairyPoint(): Vec2 {
  return getDairyGatePoint();
}

function activeObstacles(state: GameState) {
  return getActiveObstacles(
    state.coops,
    state.dataCenterLevel,
    state.buildings,
    state.truck,
  );
}

function planPath(from: Vec2, to: Vec2, state: GameState): Vec2[] {
  const planned = planDirtPath(from, to, activeObstacles(state));
  if (planned.length > 0) {
    return planned;
  }
  // No dirt route exists (e.g. an unlocked building blocks every spur):
  // wait in place rather than walking across grass.
  return [];
}

function setDestination(
  employee: EmployeeState,
  target: Vec2,
  state: GameState,
): void {
  employee.path = planPath({ x: employee.x, z: employee.z }, target, state);
}

function idle(employee: EmployeeState): void {
  // Idle employees stand still: no route home, no wandering.
  employee.goal = 'idle';
  employee.path = [];
  employee.timer = ACTION_PAUSE;
}

function isHeadingTo(employee: EmployeeState, target: Vec2): boolean {
  const waypoint = employee.path[employee.path.length - 1];
  return (
    waypoint !== undefined &&
    Math.hypot(waypoint.x - target.x, waypoint.z - target.z) < WAYPOINT_EPSILON
  );
}

function moveAlongPath(employee: EmployeeState, speed: number, dt: number) {
  let remaining = speed * dt;
  let safety = 0;
  while (remaining > 0 && employee.path.length > 0 && safety < MAX_PATH_STEPS) {
    safety += 1;
    const target = employee.path[0];
    if (!target) {
      break;
    }
    const deltaX = target.x - employee.x;
    const deltaZ = target.z - employee.z;
    const distance = Math.hypot(deltaX, deltaZ);
    if (distance > 0.01) {
      employee.facing = Math.atan2(deltaX, deltaZ);
    }
    if (distance <= remaining || distance < 1e-4) {
      employee.x = target.x;
      employee.z = target.z;
      employee.path.shift();
      remaining -= distance;
      continue;
    }
    employee.x += (deltaX / distance) * remaining;
    employee.z += (deltaZ / distance) * remaining;
    remaining = 0;
  }
}

function hasArrived(employee: EmployeeState): boolean {
  return employee.path.length === 0;
}

function waitForPause(employee: EmployeeState, dt: number): boolean {
  if (employee.timer <= 0) {
    return true;
  }
  employee.timer = Math.max(0, employee.timer - dt);
  return employee.timer <= 0;
}

function employeeSpace(state: GameState, employee: EmployeeState): number {
  const capacity = getEmployeeCarryCapacity(state.upgrades, employee.id);
  return Math.max(0, capacity - employeeCarriedTotal(employee));
}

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
      stand.cornbreadRotten -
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
    if (item.product === 'cornbread') {
      stand.cornbread += take;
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

function pickNearestEggCoop(state: GameState, employee: EmployeeState): number {
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  state.coops.forEach((coop, index) => {
    if (!coop.unlocked || coop.eggs <= 0) {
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

function pickUpFromCoop(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const coop = state.coops[employee.targetCoop];
  if (!coop?.unlocked) {
    return;
  }
  const space = employeeSpace(state, employee);
  const take = Math.min(space, coop.eggs);
  if (take <= 0) {
    return;
  }
  coop.eggs -= take;
  employee.carriedRaw += take;
  state.stats.eggsCollected += take;
  events.push({
    type: 'egg-transfer',
    from: { x: coop.x, z: coop.z + 1.25 },
    to: { x: employee.x, z: employee.z },
    toTarget: 'employee',
    count: take,
    cooked: false,
    product: 'rawEgg',
  });
}

function deliverToKitchen(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  if (!state.buildings.barnBuilt) {
    return;
  }
  const derived = getDerivedStats(state.upgrades);
  const room = Math.max(
    0,
    derived.kitchenRawCapacity - state.kitchen.raw - state.kitchen.rawRotten,
  );
  const deposit = Math.min(employee.carriedRaw, room);
  if (deposit <= 0) {
    return;
  }
  employee.carriedRaw -= deposit;
  state.kitchen.raw += deposit;
  events.push({
    type: 'egg-transfer',
    from: { x: employee.x, z: employee.z },
    to: kitchenPoint(),
    toTarget: 'kitchen',
    count: deposit,
    cooked: false,
    product: 'rawEgg',
  });
}

type EmployeeStep = (
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
) => void;

function nextCollectorGoal(state: GameState, employee: EmployeeState): void {
  employee.goal = 'deliver-kitchen';
  employee.timer = ACTION_PAUSE;
  setDestination(employee, kitchenPoint(), state);
}

function startCollectorGoal(
  state: GameState,
  employee: EmployeeState,
  _dt: number,
): void {
  if (!state.buildings.barnBuilt) {
    return;
  }
  const derived = getDerivedStats(state.upgrades);
  if (employee.carriedRaw >= derived.employeeCapacity) {
    nextCollectorGoal(state, employee);
    return;
  }
  const coopIndex = pickNearestEggCoop(state, employee);
  if (coopIndex < 0) {
    return;
  }
  employee.goal = 'collect';
  employee.targetCoop = coopIndex;
  const coop = state.coops[coopIndex];
  if (coop) {
    setDestination(employee, getCoopFrontPoint(coop), state);
  }
}

const stepCollectorAtCoop: EmployeeStep = (state, employee, dt, events) => {
  if (!hasArrived(employee)) {
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  pickUpFromCoop(state, employee, events);
  nextCollectorGoal(state, employee);
};

const stepCollectorDelivering: EmployeeStep = (state, employee, dt, events) => {
  if (!hasArrived(employee)) {
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  if (employee.goal === 'deliver-kitchen') {
    deliverToKitchen(state, employee, events);
    employee.goal = employee.carriedRaw > 0 ? 'deliver-kitchen' : 'idle';
    if (employee.carriedRaw > 0) {
      employee.timer = ACTION_PAUSE;
    }
    return;
  }
  employee.goal = 'idle';
  employee.timer = ACTION_PAUSE;
};

function stepCollector(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (employee.goal === 'idle') {
    startCollectorGoal(state, employee, dt);
  }
  if (employee.goal === 'collect') {
    stepCollectorAtCoop(state, employee, dt, events);
    return;
  }
  if (employee.goal === 'deliver-kitchen') {
    stepCollectorDelivering(state, employee, dt, events);
  }
}

function cookAtWindow(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  if (!state.buildings.barnBuilt) {
    return;
  }
  const kitchen = kitchenPoint();
  if (distanceBetween(employee, kitchen) > ARRIVE_DISTANCE) {
    if (!isHeadingTo(employee, kitchen)) {
      setDestination(employee, kitchen, state);
    }
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return;
  }
  const derived = getDerivedStats(state.upgrades);
  const hasCookWork =
    state.kitchen.raw > 0 &&
    state.kitchen.cooked + state.kitchen.cookedRotten <
      derived.kitchenCookedCapacity;
  const hasBakeryWork =
    state.buildings.bakery &&
    (state.kitchen.cornmeal >= 1
      ? state.kitchen.raw >= 1
      : state.buildings.silo.corn >= 1);
  const hasDairyWork = state.buildings.dairy.built && state.kitchen.milk >= 1;
  if (!hasCookWork && !hasBakeryWork && !hasDairyWork) {
    idle(employee);
  }
}

function stepCook(state: GameState, employee: EmployeeState, dt: number): void {
  cookAtWindow(state, employee, dt);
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
  const products: ProductId[] = ['cookedEgg', 'cornbread', 'cheese', 'butter'];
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
  const order: ProductId[] = ['cookedEgg', 'cornbread', 'cheese', 'butter'];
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
    } else if (product === 'cornbread') {
      state.kitchen.cornbread -= take;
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
  idle(employee);
}

function stepRunner(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (!state.buildings.barnBuilt) {
    return;
  }
  const hasLoad =
    employee.carriedRaw +
      employee.carriedCooked +
      employee.carriedSpecialty.reduce((total, item) => total + item.count, 0) >
    0;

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
    consider(
      'kitchen',
      kitchenPoint(),
      Math.floor(
        state.kitchen.rawRotten +
          state.kitchen.cookedRotten +
          state.kitchen.cornbreadRotten +
          state.kitchen.cheeseRotten +
          state.kitchen.butterRotten +
          state.kitchen.milkRotten,
      ),
    );
  }
  consider(
    'stand',
    standPoint(),
    Math.floor(
      state.market.stand.rawRotten +
        state.market.stand.cookedRotten +
        state.market.stand.cornbreadRotten +
        state.market.stand.cheeseRotten +
        state.market.stand.butterRotten,
    ),
  );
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

function pickUpRottenEggs(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const capacity = getEmployeeCarryCapacity(state.upgrades, employee.id);
  const space = Math.max(0, capacity - employeeCarriedTotal(employee));
  if (space <= 0) {
    return;
  }
  const from = sourcePointForRotten(state, employee);
  let picked = 0;
  if (employee.rottenSource === 'kitchen') {
    const raw = Math.min(space, Math.floor(state.kitchen.rawRotten));
    state.kitchen.rawRotten -= raw;
    const cooked = Math.min(
      space - raw,
      Math.floor(state.kitchen.cookedRotten),
    );
    state.kitchen.cookedRotten -= cooked;
    picked = raw + cooked;
  } else if (employee.rottenSource === 'stand') {
    const raw = Math.min(space, Math.floor(state.market.stand.rawRotten));
    state.market.stand.rawRotten -= raw;
    const cooked = Math.min(
      space - raw,
      Math.floor(state.market.stand.cookedRotten),
    );
    state.market.stand.cookedRotten -= cooked;
    picked = raw + cooked;
  } else if (employee.rottenSource === 'coop') {
    const coop = state.coops[employee.targetCoop];
    if (coop) {
      const take = Math.min(space, Math.floor(coop.rotten));
      coop.rotten -= take;
      picked = take;
    }
  }
  if (picked > 0) {
    employee.carriedRotten += picked;
    if (from) {
      events.push({
        type: 'egg-transfer',
        from,
        to: { x: employee.x, z: employee.z },
        toTarget: 'employee',
        count: picked,
        cooked: false,
        product: 'rawEgg',
      });
    }
  }
}

function dumpRottenAtTrash(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const trashed = Math.floor(employee.carriedRotten);
  if (trashed <= 0) {
    return;
  }
  employee.carriedRotten -= trashed;
  state.stats.eggsTrashed += trashed;
  events.push({
    type: 'egg-transfer',
    from: { x: employee.x, z: employee.z },
    to: trashPoint(),
    toTarget: 'trash',
    count: trashed,
    cooked: false,
  });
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
  if (distanceBetween(employee, sourcePoint) > PICKUP_RADIUS) {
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
  employee.goal =
    Math.floor(employee.carriedRotten) > 0 ? 'deliver-trash' : 'idle';
  employee.timer = ACTION_PAUSE;
}

function stepTrashDelivering(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  const trash = trashPoint();
  if (!hasArrived(employee)) {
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
  employee.goal = 'collect-rotten';
  employee.rottenSource = source;
  if (source === 'coop') {
    employee.targetCoop = pickNearestRottenCoop(state, employee);
  }
  const point = sourcePointForRotten(state, employee);
  if (point) {
    setDestination(employee, point, state);
  }
}

function stepTrashCollector(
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
  if (Math.floor(employee.carriedRotten) > 0) {
    employee.goal = 'deliver-trash';
    employee.timer = 0;
    setDestination(employee, trashPoint(), state);
    stepTrashDelivering(state, employee, dt, events);
    return;
  }
  startTrashGoal(state, employee, dt);
}

/* ----------------------------- Farmhand ----------------------------- */

function farmhandFindMatureCorn(
  state: GameState,
  employee: EmployeeState,
): number {
  let best = -1;
  let bestDist = Infinity;
  state.buildings.cornfield.forEach((clump, index) => {
    if (clump.regrowTimer > 0) {
      return;
    }
    const dist = distanceBetween(employee, clump);
    if (dist < bestDist) {
      best = index;
      bestDist = dist;
    }
  });
  return best;
}

function farmhandCanCut(state: GameState): boolean {
  return state.buildings.scythe && state.buildings.silo.built;
}

function farmhandCanMilk(state: GameState): boolean {
  return (
    state.buildings.dairy.built &&
    state.buildings.barnBuilt &&
    state.buildings.dairy.milk >= 1
  );
}

/** Picks the next farmhand job and sets its destination when a job starts. */
function farmhandAssignGoal(state: GameState, employee: EmployeeState): void {
  if (employee.carriedCorn > 0) {
    employee.goal = 'deliver-silo';
    employee.timer = 0;
    setDestination(employee, siloPoint(), state);
    return;
  }
  if (employee.carriedMilk > 0) {
    employee.goal = 'deliver-barn';
    employee.timer = 0;
    setDestination(employee, kitchenPoint(), state);
    return;
  }
  if (farmhandCanMilk(state) && employeeSpace(state, employee) > 0) {
    employee.goal = 'collect-milk';
    employee.timer = 0;
    setDestination(employee, dairyPoint(), state);
    return;
  }
  const clumpIndex = farmhandCanCut(state)
    ? farmhandFindMatureCorn(state, employee)
    : -1;
  if (clumpIndex >= 0 && employeeSpace(state, employee) > 0) {
    const clump = state.buildings.cornfield[clumpIndex];
    if (clump) {
      employee.goal = 'cut-corn';
      employee.cornTarget = clumpIndex;
      employee.timer = 0;
      setDestination(employee, clump, state);
      return;
    }
  }
  idle(employee);
}

function farmhandMoveStep(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): boolean {
  if (!hasArrived(employee)) {
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return true;
  }
  return false;
}

function farmhandDepositCorn(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const silo = siloPoint();
  const room = Math.max(
    0,
    getSiloCapacity(state.buildings.silo.level) - state.buildings.silo.corn,
  );
  const deposit = Math.min(Math.floor(employee.carriedCorn), room);
  if (deposit > 0) {
    employee.carriedCorn -= deposit;
    state.buildings.silo.corn += deposit;
    state.stats.cornHarvested += deposit;
    events.push({
      type: 'egg-transfer',
      from: { x: employee.x, z: employee.z },
      to: silo,
      toTarget: 'silo',
      count: deposit,
      cooked: false,
      product: 'corn',
    });
  }
}

function employeeCutCorn(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const clumpIndex = employee.cornTarget;
  const clump = state.buildings.cornfield[clumpIndex];
  if (!clump || clump.regrowTimer > 0) {
    idle(employee);
    return;
  }
  const derived = getDerivedStats(state.upgrades);
  const space = employeeSpace(state, employee);
  const take = Math.min(CORN_PER_CUT * derived.cornYield, space);
  if (take > 0) {
    clump.regrowTimer = derived.cornRegrowSeconds;
    employee.carriedCorn += take;
    state.stats.cornHarvested += take;
    events.push({
      type: 'egg-transfer',
      from: { x: clump.x, z: clump.z },
      to: { x: employee.x, z: employee.z },
      toTarget: 'employee',
      count: take,
      cooked: false,
      product: 'corn',
    });
  }
  employee.goal = 'deliver-silo';
  employee.timer = 0;
  setDestination(employee, siloPoint(), state);
}

function farmhandCollectMilk(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const space = employeeSpace(state, employee);
  const take = Math.floor(Math.min(space, state.buildings.dairy.milk));
  if (take > 0) {
    state.buildings.dairy.milk -= take;
    employee.carriedMilk += take;
    state.stats.milkCollected += take;
    events.push({
      type: 'egg-transfer',
      from: { x: FARM_LAYOUT.dairy.x, z: FARM_LAYOUT.dairy.z },
      to: { x: employee.x, z: employee.z },
      toTarget: 'employee',
      count: take,
      cooked: false,
      product: 'milk',
    });
  }
  employee.goal = 'deliver-barn';
  employee.timer = 0;
  setDestination(employee, kitchenPoint(), state);
}

function farmhandDepositMilk(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const room = Math.max(
    0,
    DAIRY_PRODUCT_CAPACITY - state.kitchen.milk - state.kitchen.milkRotten,
  );
  const deposit = Math.min(Math.floor(employee.carriedMilk), room);
  if (deposit > 0) {
    employee.carriedMilk -= deposit;
    state.kitchen.milk += deposit;
    events.push({
      type: 'egg-transfer',
      from: { x: employee.x, z: employee.z },
      to: kitchenPoint(),
      toTarget: 'kitchen',
      count: deposit,
      cooked: true,
      product: 'milk',
    });
  }
}

function stepFarmhand(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (employee.goal === 'idle') {
    farmhandAssignGoal(state, employee);
  }
  if (employee.goal === 'idle') {
    return;
  }
  if (farmhandMoveStep(state, employee, dt)) {
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  switch (employee.goal) {
    case 'cut-corn':
      employeeCutCorn(state, employee, events);
      return;
    case 'deliver-silo':
      farmhandDepositCorn(state, employee, events);
      employee.goal = 'idle';
      employee.timer = ACTION_PAUSE;
      return;
    case 'collect-milk':
      farmhandCollectMilk(state, employee, events);
      return;
    case 'deliver-barn':
      farmhandDepositMilk(state, employee, events);
      employee.goal = 'idle';
      employee.timer = ACTION_PAUSE;
      return;
    default:
      employee.goal = 'idle';
  }
}

/* ----------------------------- Harvester ----------------------------- */

function harvesterFindMatureCorn(
  state: GameState,
  employee: EmployeeState,
): number {
  let best = -1;
  let bestDist = Infinity;
  state.buildings.cornfield.forEach((clump, index) => {
    if (clump.regrowTimer > 0) {
      return;
    }
    const dist = distanceBetween(employee, clump);
    if (dist < bestDist) {
      best = index;
      bestDist = dist;
    }
  });
  return best;
}

function harvesterAssignGoal(state: GameState, employee: EmployeeState): void {
  if (employee.carriedCorn > 0) {
    employee.goal = 'deliver-silo';
    employee.timer = 0;
    setDestination(employee, siloPoint(), state);
    return;
  }
  const clumpIndex = harvesterFindMatureCorn(state, employee);
  if (clumpIndex >= 0 && employeeSpace(state, employee) > 0) {
    const clump = state.buildings.cornfield[clumpIndex];
    if (clump) {
      employee.goal = 'cut-corn';
      employee.cornTarget = clumpIndex;
      employee.timer = 0;
      setDestination(employee, clump, state);
      return;
    }
  }
  idle(employee);
}

function harvesterCutCorn(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const clumpIndex = employee.cornTarget;
  const clump = state.buildings.cornfield[clumpIndex];
  if (!clump || clump.regrowTimer > 0) {
    idle(employee);
    return;
  }
  const derived = getDerivedStats(state.upgrades);
  const space = employeeSpace(state, employee);
  const take = Math.min(CORN_PER_CUT * derived.cornYield, space);
  if (take > 0) {
    clump.regrowTimer = derived.cornRegrowSeconds;
    employee.carriedCorn += take;
    state.stats.cornHarvested += take;
    events.push({
      type: 'egg-transfer',
      from: { x: clump.x, z: clump.z },
      to: { x: employee.x, z: employee.z },
      toTarget: 'employee',
      count: take,
      cooked: false,
      product: 'corn',
    });
  }
  employee.goal = 'deliver-silo';
  employee.timer = 0;
  setDestination(employee, siloPoint(), state);
}

function harvesterDepositCorn(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const silo = siloPoint();
  const room = Math.max(
    0,
    getSiloCapacity(state.buildings.silo.level) - state.buildings.silo.corn,
  );
  const deposit = Math.min(Math.floor(employee.carriedCorn), room);
  if (deposit > 0) {
    employee.carriedCorn -= deposit;
    state.buildings.silo.corn += deposit;
    state.stats.cornHarvested += deposit;
    events.push({
      type: 'egg-transfer',
      from: { x: employee.x, z: employee.z },
      to: silo,
      toTarget: 'silo',
      count: deposit,
      cooked: false,
      product: 'corn',
    });
  }
}

function stepHarvester(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (!state.buildings.silo.built) {
    idle(employee);
    return;
  }
  if (employee.goal === 'idle') {
    harvesterAssignGoal(state, employee);
  }
  if (employee.goal === 'idle') {
    return;
  }
  if (!hasArrived(employee)) {
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  switch (employee.goal) {
    case 'cut-corn':
      harvesterCutCorn(state, employee, events);
      return;
    case 'deliver-silo':
      harvesterDepositCorn(state, employee, events);
      employee.goal = 'idle';
      employee.timer = ACTION_PAUSE;
      return;
    default:
      employee.goal = 'idle';
  }
}

const EMPLOYEE_STEPS: Record<AutomationId, EmployeeStep> = {
  autoCollector: stepCollector,
  autoCook: stepCook,
  marketRunner: stepRunner,
  autoTrash: stepTrashCollector,
  farmhand: stepFarmhand,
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
  for (const id of AUTOMATION_ORDER) {
    if (!state.automation[id]) {
      continue;
    }
    const employee = state.employees[id];
    if (!employee) {
      continue;
    }
    const rotted = updateEmployeeCarryRot(
      employee,
      dt,
      getDerivedStats(state.upgrades).rotMultiplier,
    );
    if (rotted > 0) {
      state.stats.eggsRotten += rotted;
    }
    EMPLOYEE_STEPS[id](state, employee, dt, events);
  }
}

export { PATH_CLEARANCE };
