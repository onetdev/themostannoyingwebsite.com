import {
  CORN_FEED_PER_HEN_PER_SECOND,
  CORN_HAND_PICK_YIELD,
  CORN_PER_CUT,
  DAIRY_FILL_INTERVAL,
  DAIRY_PRODUCT_CAPACITY,
  distanceBetween,
  FARM_LAYOUT,
  getCoopEggCapacity,
  getCoopLayInterval,
  getDairyCapacity,
  getDerivedStats,
  getSiloCapacity,
  hasBarn,
} from '../config';
import type { CoopState, GameState, SimulationEvent, Vec2 } from '../types';

const CORN_CUT_RADIUS = 0.75;
const SILO_DEPOSIT_RADIUS = 1.8;
const DAIRY_COLLECT_RADIUS = 1.9;
const BARN_DELIVERY_RADIUS = 2.4;
const BARN_INTERACTION_RADIUS = 2.8;

function coopHasEggRoom(coop: CoopState): boolean {
  return coop.eggs + coop.rotten < getCoopEggCapacity(coop.storageLevel);
}

/** Hens that can lay right now (unlocked coop with egg storage room). */
function layingHenCount(state: GameState): number {
  return state.coops.reduce(
    (total, coop) =>
      coop.unlocked && coop.hens > 0 && coopHasEggRoom(coop)
        ? total + coop.hens
        : total,
    0,
  );
}

/**
 * Coops only lay while the silo has corn. Each laying hen consumes corn over
 * time from the silo stock; without a silo or corn, laying pauses. Hens in a
 * full coop do not eat.
 */
export function updateCoops(state: GameState, dt: number): void {
  const silo = state.buildings.silo;
  const cornAvailable = silo.built && silo.corn > 0;
  if (cornAvailable) {
    const hens = layingHenCount(state);
    if (hens > 0) {
      const consumed = Math.min(
        silo.corn,
        hens * CORN_FEED_PER_HEN_PER_SECOND * dt,
      );
      silo.corn = Math.max(0, silo.corn - consumed);
    }
  }
  const feedStopped = !cornAvailable;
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
  for (const clump of state.buildings.cornfield) {
    if (clump.regrowTimer > 0) {
      clump.regrowTimer = Math.max(0, clump.regrowTimer - dt);
    }
  }
}

function workerCornSpace(state: GameState): number {
  const derived = getDerivedStats(state.upgrades);
  const worker = state.worker;
  return (
    derived.capacity -
    worker.carriedRaw -
    worker.carriedCooked -
    worker.carriedRotten -
    worker.carriedCorn -
    worker.carriedMilk
  );
}

function emitCornHarvest(
  state: GameState,
  clump: { x: number; z: number },
  take: number,
  events: SimulationEvent[],
): void {
  events.push({
    type: 'egg-transfer',
    from: { x: clump.x, z: clump.z },
    to: { x: state.worker.x, z: state.worker.z },
    toTarget: 'worker',
    count: take,
    cooked: false,
    product: 'corn',
  });
}

/** Scythe harvest: instant cut of every mature clump in reach. */
function cutCornWithScythe(
  state: GameState,
  derived: ReturnType<typeof getDerivedStats>,
  events: SimulationEvent[],
): number {
  let harvested = 0;
  const worker = state.worker;
  for (const clump of state.buildings.cornfield) {
    if (clump.regrowTimer > 0) {
      continue;
    }
    const space = workerCornSpace(state);
    if (space <= 0) {
      break;
    }
    const distance = Math.hypot(clump.x - worker.x, clump.z - worker.z);
    if (distance > CORN_CUT_RADIUS) {
      continue;
    }
    const take = Math.min(CORN_PER_CUT * derived.cornYield, space);
    if (take <= 0) {
      continue;
    }
    clump.regrowTimer = derived.cornRegrowSeconds;
    worker.carriedCorn += take;
    state.stats.cornHarvested += take;
    harvested += take;
    emitCornHarvest(state, clump, take, events);
  }
  return harvested;
}

/**
 * Hand pick: without a scythe the worker must hold near one mature clump for
 * `handPickSeconds` and gets a single corn cob before the clump regrows.
 * The timer resets as soon as the worker walks away.
 */
function handPickCornAtWorker(
  state: GameState,
  derived: ReturnType<typeof getDerivedStats>,
  dt: number,
  events: SimulationEvent[],
): number {
  const worker = state.worker;
  if (!worker || state.buildings.cornfield.length === 0) {
    return 0;
  }
  let nearest = -1;
  let nearestDistance = Infinity;
  state.buildings.cornfield.forEach((clump, index) => {
    if (clump.regrowTimer > 0) {
      return;
    }
    const distance = Math.hypot(clump.x - worker.x, clump.z - worker.z);
    if (distance <= CORN_CUT_RADIUS && distance < nearestDistance) {
      nearest = index;
      nearestDistance = distance;
    }
  });
  if (nearest < 0 || workerCornSpace(state) <= 0) {
    worker.handPickTimer = 0;
    worker.handPickTarget = -1;
    return 0;
  }
  if (worker.handPickTarget !== nearest) {
    worker.handPickTarget = nearest;
    worker.handPickTimer = 0;
  }
  worker.handPickTimer += dt;
  if (worker.handPickTimer < derived.handPickSeconds) {
    return 0;
  }
  const clump = state.buildings.cornfield[nearest];
  worker.handPickTimer = 0;
  worker.handPickTarget = -1;
  if (!clump) {
    return 0;
  }
  const take = Math.min(
    CORN_HAND_PICK_YIELD * derived.cornYield,
    Math.ceil(workerCornSpace(state)),
  );
  if (take <= 0) {
    return 0;
  }
  clump.regrowTimer = derived.cornRegrowSeconds;
  worker.carriedCorn += take;
  state.stats.cornHarvested += take;
  emitCornHarvest(state, clump, take, events);
  return take;
}

/** Cuts corn with the scythe or slowly hand-picks it without one. */
export function cutCornAtWorker(
  state: GameState,
  events: SimulationEvent[],
  dt: number,
): number {
  const derived = getDerivedStats(state.upgrades);
  if (state.buildings.scythe) {
    state.worker.handPickTimer = 0;
    state.worker.handPickTarget = -1;
    return cutCornWithScythe(state, derived, events);
  }
  return handPickCornAtWorker(state, derived, dt, events);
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
