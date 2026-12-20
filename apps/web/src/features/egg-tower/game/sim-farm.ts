import {
  BARN_FEED_RADIUS,
  CORN_CLUMP_REGROW_SECONDS,
  CORN_FEED_PER_HEN_PER_SECOND,
  CORN_PER_CUT,
  DAIRY_FILL_INTERVAL,
  DAIRY_PRODUCT_CAPACITY,
  distanceBetween,
  FARM_LAYOUT,
  getCoopEggCapacity,
  getCoopLayInterval,
  getCornFieldActionPoint,
  getDairyCapacity,
  getDairyGatePoint,
  getDerivedStats,
  getSiloCapacity,
  hasBarn,
  STARTER_CASH,
} from './config';
import { addStandProduct, getStandRottenTotal, getStandTotal } from './goods';
import type { GameState, ProductId, SimulationEvent, Vec2 } from './types';

export { STARTER_CASH };

const CORN_CUT_RADIUS = 0.75;
const SILO_DEPOSIT_RADIUS = 1.8;
const DAIRY_COLLECT_RADIUS = 1.9;
const BARN_DELIVERY_RADIUS = 2.4;
const BARN_INTERACTION_RADIUS = 2.8;

/** Total fresh eggs laid across all unlocked coops. */
function totalHenCount(state: GameState): number {
  return state.coops.reduce(
    (total, coop) => total + (coop.unlocked ? coop.hens : 0),
    0,
  );
}

/**
 * Coops only lay while the silo has corn. Each laying hen consumes corn over
 * time from the silo stock; without a silo or corn, laying pauses.
 */
export function updateCoops(state: GameState, dt: number): void {
  const silo = state.buildings.silo;
  const cornAvailable = silo.built && silo.corn > 0;
  const hens = totalHenCount(state);
  if (cornAvailable && hens > 0) {
    const consumed = Math.min(
      silo.corn,
      hens * CORN_FEED_PER_HEN_PER_SECOND * dt,
    );
    silo.corn = Math.max(0, silo.corn - consumed);
  }
  const feedStopped = state.accounting.feedUnpaid || !cornAvailable;
  for (const coop of state.coops) {
    if (!coop.unlocked || coop.hens <= 0) {
      continue;
    }
    if (feedStopped) {
      coop.layTimer = Math.min(coop.layTimer, 0.5);
      continue;
    }
    const layInterval = getCoopLayInterval();
    const eggCapacity = getCoopEggCapacity(coop.storageLevel);
    coop.layTimer += dt * coop.hens;
    let laid = 0;
    while (
      coop.layTimer >= layInterval &&
      coop.eggs + coop.rotten < eggCapacity &&
      laid < 8
    ) {
      coop.layTimer -= layInterval;
      coop.eggs += 1;
      state.stats.eggsLaid += 1;
      laid += 1;
    }
    if (coop.eggs + coop.rotten >= eggCapacity) {
      coop.layTimer = Math.min(coop.layTimer, layInterval);
    }
  }
}

/** Advances clump regrowth timers for the northern cornfield. */
export function updateCornfield(state: GameState, dt: number): void {
  if (!state.buildings.scythe) {
    // Without a scythe, the field still regrows but cannot be cut.
  }
  for (const clump of state.buildings.cornfield) {
    if (clump.regrowTimer > 0) {
      clump.regrowTimer = Math.max(0, clump.regrowTimer - dt);
    }
  }
}

/** Cuts any mature corn clumps the worker walks into when holding a scythe. */
export function cutCornAtWorker(
  state: GameState,
  events: SimulationEvent[],
): number {
  if (!state.buildings.scythe) {
    return 0;
  }
  const derived = getDerivedStats(state.upgrades);
  let harvested = 0;
  const worker = state.worker;
  for (const clump of state.buildings.cornfield) {
    if (clump.regrowTimer > 0) {
      continue;
    }
    const space =
      derived.capacity -
      worker.carriedRaw -
      worker.carriedCooked -
      worker.carriedRotten -
      worker.carriedCorn -
      worker.carriedMilk;
    if (space <= 0) {
      break;
    }
    const distance = Math.hypot(clump.x - worker.x, clump.z - worker.z);
    if (distance > CORN_CUT_RADIUS) {
      continue;
    }
    const take = Math.min(CORN_PER_CUT, space);
    if (take <= 0) {
      continue;
    }
    clump.regrowTimer = CORN_CLUMP_REGROW_SECONDS;
    worker.carriedCorn += take;
    state.stats.cornHarvested += take;
    harvested += take;
    events.push({
      type: 'egg-transfer',
      from: { x: clump.x, z: clump.z },
      to: { x: worker.x, z: worker.z },
      toTarget: 'worker',
      count: take,
      cooked: false,
      product: 'corn',
    });
  }
  return harvested;
}

/** Deposits carried corn into the silo when the worker stands near it. */
export function depositCornAtSilo(
  state: GameState,
  events: SimulationEvent[],
): void {
  const silo = state.buildings.silo;
  const worker = state.worker;
  if (!silo.built || worker.carriedCorn <= 0) {
    return;
  }
  const point: Vec2 = {
    x: FARM_LAYOUT.silo.x,
    z: FARM_LAYOUT.silo.z,
  };
  if (
    Math.hypot(point.x - worker.x, point.z - worker.z) > SILO_DEPOSIT_RADIUS
  ) {
    return;
  }
  const capacity = getSiloCapacity(silo.level);
  const room = Math.max(0, capacity - silo.corn);
  const deposit = Math.min(worker.carriedCorn, room);
  if (deposit <= 0) {
    return;
  }
  worker.carriedCorn -= deposit;
  silo.corn += deposit;
  events.push({
    type: 'egg-transfer',
    from: { x: worker.x, z: worker.z },
    to: { x: FARM_LAYOUT.silo.x, z: FARM_LAYOUT.silo.z },
    toTarget: 'silo',
    count: deposit,
    cooked: false,
    product: 'corn',
  });
}

/** Collects milk cans at the dairy pasture into the worker's carry. */
export function collectMilkAtDairy(
  state: GameState,
  events: SimulationEvent[],
): void {
  const dairy = state.buildings.dairy;
  const worker = state.worker;
  if (!dairy.built || dairy.milk <= 0) {
    return;
  }
  if (
    distanceBetween(
      { x: FARM_LAYOUT.dairy.x, z: FARM_LAYOUT.dairy.z },
      worker,
    ) > DAIRY_COLLECT_RADIUS
  ) {
    return;
  }
  const derived = getDerivedStats(state.upgrades);
  const space =
    derived.capacity -
    worker.carriedRaw -
    worker.carriedCooked -
    worker.carriedRotten -
    worker.carriedCorn -
    worker.carriedMilk;
  const take = Math.floor(Math.min(space, dairy.milk));
  if (take <= 0) {
    return;
  }
  dairy.milk -= take;
  worker.carriedMilk += take;
  state.stats.milkCollected += take;
  events.push({
    type: 'egg-transfer',
    from: { x: FARM_LAYOUT.dairy.x, z: FARM_LAYOUT.dairy.z },
    to: { x: worker.x, z: worker.z },
    toTarget: 'worker',
    count: take,
    cooked: false,
    product: 'milk',
  });
}

/** Advances dairy milk production over time. */
export function updateDairy(state: GameState, dt: number): void {
  const dairy = state.buildings.dairy;
  if (!dairy.built) {
    return;
  }
  const capacity = getDairyCapacity(dairy.level);
  if (dairy.milk >= capacity) {
    dairy.fillTimer = 0;
    return;
  }
  dairy.fillTimer += dt;
  let filled = 0;
  while (
    dairy.fillTimer >= DAIRY_FILL_INTERVAL &&
    dairy.milk < capacity &&
    filled < 4
  ) {
    dairy.fillTimer -= DAIRY_FILL_INTERVAL;
    dairy.milk += 1;
    filled += 1;
  }
}

/** Delivers carried milk into the barn churn when the worker is near it. */
export function depositMilkAtBarn(
  state: GameState,
  events: SimulationEvent[],
): void {
  const worker = state.worker;
  if (!hasBarn(state) || worker.carriedMilk <= 0) {
    return;
  }
  if (
    distanceBetween(
      { x: FARM_LAYOUT.kitchen.x, z: FARM_LAYOUT.kitchen.z },
      worker,
    ) > BARN_DELIVERY_RADIUS
  ) {
    return;
  }
  const room = Math.max(
    0,
    DAIRY_PRODUCT_CAPACITY - state.kitchen.milk - state.kitchen.milkRotten,
  );
  const deposit = Math.min(worker.carriedMilk, room);
  if (deposit <= 0) {
    return;
  }
  worker.carriedMilk -= deposit;
  state.kitchen.milk += deposit;
  events.push({
    type: 'egg-transfer',
    from: { x: worker.x, z: worker.z },
    to: { x: FARM_LAYOUT.kitchen.x, z: FARM_LAYOUT.kitchen.z },
    toTarget: 'kitchen',
    count: deposit,
    cooked: true,
    product: 'milk',
  });
}

/** True when the worker is close enough to the barn to interact with it. */
export function workerNearBarn(state: GameState): boolean {
  if (!hasBarn(state)) {
    return false;
  }
  return (
    distanceBetween(
      { x: FARM_LAYOUT.kitchen.x, z: FARM_LAYOUT.kitchen.z },
      { x: state.worker.x, z: state.worker.z },
    ) <= BARN_INTERACTION_RADIUS
  );
}

export function workerNearSilo(state: GameState): boolean {
  return (
    distanceBetween(
      { x: FARM_LAYOUT.silo.x, z: FARM_LAYOUT.silo.z },
      { x: state.worker.x, z: state.worker.z },
    ) <= BARN_FEED_RADIUS
  );
}

export function workerNearDairy(state: GameState): boolean {
  return (
    distanceBetween(
      { x: FARM_LAYOUT.dairy.x, z: FARM_LAYOUT.dairy.z },
      { x: state.worker.x, z: state.worker.z },
    ) <= BARN_FEED_RADIUS
  );
}

export function workerNearCornfield(state: GameState): boolean {
  return (
    distanceBetween(getCornFieldActionPoint(), {
      x: state.worker.x,
      z: state.worker.z,
    }) <= 4.5
  );
}

export interface RecipeStock {
  product: ProductId;
  label: string;
  input: ProductId;
  inputCount: number;
  output: ProductId;
  outputCount: number;
  timerField: 'cookTimer' | 'bakeTimer' | 'churnTimer';
  duration: number;
  capacity: number;
  requiresBakery?: boolean;
  requiresDairy?: boolean;
}

/** Recipes the barn can run once its add-ons are built. */
export function getKitchenRecipes(state: GameState): RecipeStock[] {
  const derived = getDerivedStats(state.upgrades);
  const recipes: RecipeStock[] = [
    {
      product: 'cookedEgg',
      label: 'cook',
      input: 'rawEgg',
      inputCount: 1,
      output: 'cookedEgg',
      outputCount: 1,
      timerField: 'cookTimer',
      duration: derived.cookDuration,
      capacity: derived.kitchenCookedCapacity,
    },
  ];
  if (state.buildings.bakery && state.buildings.barnBuilt) {
    recipes.push({
      product: 'cornmeal',
      label: 'mill',
      input: 'corn',
      inputCount: 1,
      output: 'cornmeal',
      outputCount: 1,
      timerField: 'bakeTimer',
      duration: derived.millDuration,
      capacity: 8,
      requiresBakery: true,
    });
    recipes.push({
      product: 'cornbread',
      label: 'bake',
      input: 'cornmeal',
      inputCount: 1,
      output: 'cornbread',
      outputCount: 1,
      timerField: 'bakeTimer',
      duration: derived.bakeDuration,
      capacity: 8,
      requiresBakery: true,
    });
  }
  if (state.buildings.dairy.built && state.buildings.barnBuilt) {
    recipes.push({
      product: 'cheese',
      label: 'churn',
      input: 'milk',
      inputCount: 2,
      output: 'cheese',
      outputCount: 1,
      timerField: 'churnTimer',
      duration: derived.churnDuration,
      capacity: DAIRY_PRODUCT_CAPACITY,
      requiresDairy: true,
    });
    recipes.push({
      product: 'butter',
      label: 'churn',
      input: 'milk',
      inputCount: 1,
      output: 'butter',
      outputCount: 1,
      timerField: 'churnTimer',
      duration: derived.churnDuration,
      capacity: DAIRY_PRODUCT_CAPACITY,
      requiresDairy: true,
    });
  }
  return recipes;
}

export function getBarnDeliveryPoint(): Vec2 {
  return { x: FARM_LAYOUT.kitchen.x + 2.15, z: FARM_LAYOUT.kitchen.z + 0.25 };
}

export function getSiloInteractionPoint(): Vec2 {
  return { x: FARM_LAYOUT.silo.x + 0.1, z: FARM_LAYOUT.silo.z + 1.45 };
}

export function getDairyInteractionPoint(): Vec2 {
  return { x: FARM_LAYOUT.dairy.x + 0.2, z: FARM_LAYOUT.dairy.z + 1.9 };
}

export function getSiloDisplayPoint(): Vec2 {
  return { x: FARM_LAYOUT.silo.x, z: FARM_LAYOUT.silo.z };
}

export function getStandOrdersFor(state: GameState): ProductId[] {
  const products: ProductId[] = ['rawEgg', 'cookedEgg'];
  if (state.buildings.bakery && state.buildings.barnBuilt) {
    products.push('cornbread');
  }
  if (state.buildings.dairy.built && state.buildings.barnBuilt) {
    products.push('cheese', 'butter');
  }
  return products;
}

export {
  addStandProduct,
  getDairyGatePoint,
  getStandRottenTotal,
  getStandTotal,
};
