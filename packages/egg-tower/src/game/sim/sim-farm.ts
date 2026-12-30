import { buildingsConfig, farmConfig, simulationConfig } from '#/config';
import {
  type DerivedStats,
  distanceBetween,
  getCoopEggCapacityForBuildings,
  getCoopLayInterval,
  getDerivedStats,
  getDerivedStatsForState,
  getMilkStorageCapacity,
  getSiloCapacity,
  hasBarn,
} from '#/game/derived-stats';
import { FARM_LAYOUT, getColdCellarPoint } from '#/game/layout/positions';
import type { CoopState, GameState, SimulationEvent, Vec2 } from '#/game/types';

/**
 * Wheat one cow eats per second while the pasture is producing. Mirrors the
 * per-hen feed rate: cows, like hens, pause production when the silo is empty.
 */

function coopHasEggRoom(
  coop: CoopState,
  buildings: GameState['buildings'],
): boolean {
  return coop.eggs + coop.rotten < getCoopEggCapacityForBuildings(buildings);
}

/** Hens that can lay right now (unlocked coop with egg storage room). */
function layingHenCount(state: GameState): number {
  return state.coops.reduce(
    (total, coop) =>
      coop.unlocked && coop.hens > 0 && coopHasEggRoom(coop, state.buildings)
        ? total + coop.hens
        : total,
    0,
  );
}

/**
 * Coops only lay while the silo has wheat. Each laying hen consumes wheat over
 * time from the silo stock; without a silo or wheat, laying pauses. Hens in a
 * full coop do not eat.
 */
export function updateCoops(state: GameState, dt: number): void {
  const silo = state.buildings.silo;
  const wheatAvailable = silo.built && silo.wheat > 0;
  if (wheatAvailable) {
    const hens = layingHenCount(state);
    if (hens > 0) {
      const consumed = Math.min(
        silo.wheat,
        hens * farmConfig.wheat.feedPerHenPerSecond * dt,
      );
      silo.wheat = Math.max(0, silo.wheat - consumed);
    }
  }
  const feedStopped = !wheatAvailable;
  for (const coop of state.coops) {
    if (!coop.unlocked || coop.hens <= 0) {
      continue;
    }
    if (feedStopped) {
      coop.layTimer = Math.min(coop.layTimer, 0.5);
      continue;
    }
    const layInterval = getCoopLayInterval();
    const eggCapacity = getCoopEggCapacityForBuildings(state.buildings);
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

/** Advances clump regrowth timers for the northern wheat field. */
export function updateWheatField(state: GameState, dt: number): void {
  for (const clump of state.buildings.wheatField) {
    if (clump.regrowTimer > 0) {
      clump.regrowTimer = Math.max(0, clump.regrowTimer - dt);
    }
  }
}

/**
 * Free basket space left on the worker, counting every carried product so
 * eggs, wheat and milk share one capacity pool.
 */
export function workerCarrySpace(state: GameState, capacity?: number): number {
  const worker = state.worker;
  const totalCarried =
    worker.carriedRaw +
    worker.carriedCooked +
    worker.carriedRotten +
    worker.carriedWheat +
    worker.carriedMilk;
  const limit = capacity ?? getDerivedStats(state.upgrades).capacity;
  return Math.max(0, limit - totalCarried);
}

function emitWheatHarvest(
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
    product: 'wheat',
  });
}

/** Scythe harvest: instant cut of every mature clump in reach. */
function cutWheatWithScythe(
  state: GameState,
  derived: DerivedStats,
  events: SimulationEvent[],
): number {
  let harvested = 0;
  const worker = state.worker;
  for (const clump of state.buildings.wheatField) {
    if (clump.regrowTimer > 0) {
      continue;
    }
    const space = workerCarrySpace(state);
    if (space <= 0) {
      break;
    }
    const distance = Math.hypot(clump.x - worker.x, clump.z - worker.z);
    if (distance > simulationConfig.interaction.wheatCut) {
      continue;
    }
    const take = Math.min(farmConfig.wheat.perCut * derived.wheatYield, space);
    if (take <= 0) {
      continue;
    }
    clump.regrowTimer = derived.wheatRegrowSeconds;
    worker.carriedWheat += take;
    state.stats.wheatHarvested += take;
    harvested += take;
    emitWheatHarvest(state, clump, take, events);
  }
  return harvested;
}

/**
 * Hand pick: without a scythe the worker must hold near one mature clump for
 * `handPickSeconds` and gets a single wheat sheaf before the clump regrows.
 * The timer resets as soon as the worker walks away.
 */
function handPickWheatAtWorker(
  state: GameState,
  derived: DerivedStats,
  dt: number,
  events: SimulationEvent[],
): number {
  const worker = state.worker;
  if (!worker || state.buildings.wheatField.length === 0) {
    return 0;
  }
  let nearest = -1;
  let nearestDistance = Infinity;
  state.buildings.wheatField.forEach((clump, index) => {
    if (clump.regrowTimer > 0) {
      return;
    }
    const distance = Math.hypot(clump.x - worker.x, clump.z - worker.z);
    if (
      distance <= simulationConfig.interaction.wheatCut &&
      distance < nearestDistance
    ) {
      nearest = index;
      nearestDistance = distance;
    }
  });
  if (nearest < 0 || workerCarrySpace(state) <= 0) {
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
  const clump = state.buildings.wheatField[nearest];
  worker.handPickTimer = 0;
  worker.handPickTarget = -1;
  if (!clump) {
    return 0;
  }
  const take = Math.min(
    farmConfig.wheat.handPickYield * derived.wheatYield,
    Math.ceil(workerCarrySpace(state)),
  );
  if (take <= 0) {
    return 0;
  }
  clump.regrowTimer = derived.wheatRegrowSeconds;
  worker.carriedWheat += take;
  state.stats.wheatHarvested += take;
  emitWheatHarvest(state, clump, take, events);
  return take;
}

/** Cuts wheat with the scythe or slowly hand-picks it without one. */
export function cutWheatAtWorker(
  state: GameState,
  events: SimulationEvent[],
  dt: number,
): number {
  const derived = getDerivedStatsForState(state);
  if (state.buildings.scythe) {
    state.worker.handPickTimer = 0;
    state.worker.handPickTarget = -1;
    return cutWheatWithScythe(state, derived, events);
  }
  return handPickWheatAtWorker(state, derived, dt, events);
}

/**
 * Silo wheat capacity. The `silo` upgrade track is canonical; the legacy
 * building station also bumped `buildings.silo.level`, so the larger of the two
 * wins until both purchase paths settle on one (see shard notes).
 */
export function siloWheatCapacity(state: GameState): number {
  const level = Math.max(
    1,
    Math.floor(state.upgrades.silo),
    Math.floor(state.buildings.silo.level),
  );
  return getSiloCapacity(level);
}

/** Deposits carried wheat into the silo when the worker stands near it. */
export function depositWheatAtSilo(
  state: GameState,
  events: SimulationEvent[],
): void {
  const silo = state.buildings.silo;
  const worker = state.worker;
  if (!silo.built || worker.carriedWheat <= 0) {
    return;
  }
  const point: Vec2 = {
    x: FARM_LAYOUT.silo.x,
    z: FARM_LAYOUT.silo.z,
  };
  if (
    Math.hypot(point.x - worker.x, point.z - worker.z) >
    simulationConfig.interaction.siloDeposit
  ) {
    return;
  }
  const capacity = siloWheatCapacity(state);
  const room = Math.max(0, capacity - silo.wheat);
  const deposit = Math.min(worker.carriedWheat, room);
  if (deposit <= 0) {
    return;
  }
  worker.carriedWheat -= deposit;
  silo.wheat += deposit;
  events.push({
    type: 'egg-transfer',
    from: { x: worker.x, z: worker.z },
    to: { x: FARM_LAYOUT.silo.x, z: FARM_LAYOUT.silo.z },
    toTarget: 'silo',
    count: deposit,
    cooked: false,
    product: 'wheat',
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
    ) > simulationConfig.interaction.dairyCollect
  ) {
    return;
  }
  const space = workerCarrySpace(state);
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

/**
 * Advances cattle-area milk production over time. Each cow contributes one
 * unit of progress every `buildingsConfig.dairy.milkIntervalSeconds`, up to the area's capacity.
 * Like hens, cows only produce while the silo holds wheat; an empty silo
 * pauses production without resetting progress.
 */
export function updateDairy(state: GameState, dt: number): void {
  const dairy = state.buildings.dairy;
  if (!dairy.built) {
    dairy.fillTimer = 0;
    return;
  }
  const cows = Math.min(
    buildingsConfig.dairy.maxCows,
    Math.max(0, Math.floor(dairy.cows)),
  );
  if (cows <= 0) {
    dairy.fillTimer = 0;
    return;
  }
  const capacity = getMilkStorageCapacity(state.buildings);
  if (dairy.milk >= capacity) {
    // A full pasture does not eat (mirrors full coops not feeding hens).
    dairy.fillTimer = 0;
    return;
  }
  const silo = state.buildings.silo;
  if (!silo.built || silo.wheat <= 0) {
    // Empty silo pauses production without resetting progress.
    return;
  }
  const consumed = Math.min(
    silo.wheat,
    cows * farmConfig.cowFeedPerSecond * dt,
  );
  silo.wheat = Math.max(0, silo.wheat - consumed);
  dairy.fillTimer += dt * cows;
  const room = capacity - dairy.milk;
  const produced = Math.min(
    room,
    Math.floor(dairy.fillTimer / buildingsConfig.dairy.milkIntervalSeconds),
  );
  if (produced > 0) {
    dairy.fillTimer -= produced * buildingsConfig.dairy.milkIntervalSeconds;
    dairy.milk += produced;
    state.stats.milkProduced += produced;
  }
  if (dairy.milk >= capacity) {
    dairy.fillTimer = 0;
  }
}

/**
 * Delivers carried milk into the cold cellar's churn when the worker is near
 * it. Before the cold cellar exists milk still goes to the barn (the old
 * churn point), but the barn no longer produces cheese/butter from it.
 */
export function depositMilkAtBarn(
  state: GameState,
  events: SimulationEvent[],
): void {
  const worker = state.worker;
  if (!hasBarn(state) || worker.carriedMilk <= 0) {
    return;
  }
  const deliveryPoint = state.buildings.coldCellar
    ? getColdCellarPoint()
    : { x: FARM_LAYOUT.kitchen.x, z: FARM_LAYOUT.kitchen.z };
  if (
    distanceBetween(deliveryPoint, worker) >
    simulationConfig.interaction.barnDelivery
  ) {
    return;
  }
  const room = Math.max(
    0,
    getMilkStorageCapacity(state.buildings) -
      state.kitchen.milk -
      state.kitchen.milkRotten,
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
    to: deliveryPoint,
    toTarget: state.buildings.coldCellar ? 'cold-cellar' : 'kitchen',
    count: deposit,
    cooked: true,
    product: 'milk',
  });
}

/** True when the worker is close enough to the cold cellar hatch. */
export function workerNearColdCellar(state: GameState): boolean {
  if (!state.buildings.coldCellar) {
    return false;
  }
  return (
    distanceBetween(getColdCellarPoint(), {
      x: state.worker.x,
      z: state.worker.z,
    }) <= simulationConfig.interaction.barnInteraction
  );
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
    ) <= simulationConfig.interaction.barnInteraction
  );
}
