import {
  clampInt,
  isRecord,
  readCoordinate,
  readFinite,
  readNonNegative,
} from '@maw/utils/sanitize';
import {
  clockConfig,
  economyConfig,
  persistenceConfig,
  ufoConfig,
  worldConfig,
} from '#/config';
import { getDerivedStats } from '#/game/derived-stats';
import { roundCurrency } from '#/game/economy';
import { TOTAL_GOALS } from '#/game/goals';
import { FARM_LAYOUT } from '#/game/layout/positions';
import { createDogState } from '#/game/sim/dog';
import { createInitialState } from '#/game/sim/simulation';
import type { GameState } from '#/game/types';
import {
  clampStand,
  readAccounting,
  readAutomation,
  readBuildings,
  readCheats,
  readClock,
  readCoops,
  readCustomers,
  readEmployees,
  readExplosions,
  readKitchen,
  readLamps,
  readLoans,
  readPondFeed,
  readPurchaseBanks,
  readPurchases,
  readStand,
  readStats,
  readStatsHistory,
  readTruckLoad,
  readUpgrades,
  reseedCustomers,
  seedEmployeesForGrid,
} from './readers/index';

/**
 * Loads a saved farm state. Only the current save version is accepted;
 * anything older, malformed or missing falls back to a fresh
 * `createInitialState()` farm so a stale or hand-edited save can never break
 * the simulation.
 */
export function parseSavedState(raw: unknown): GameState {
  const initial = createInitialState();
  if (!isRecord(raw) || raw.version !== persistenceConfig.saveVersion) {
    return initial;
  }

  const upgrades = readUpgrades(raw.upgrades);
  const purchases = readPurchases(raw.purchases);
  const derived = getDerivedStats(upgrades);
  const { elapsed, timeOfDay, day } = readClock(raw);
  const stats = readStats(raw.stats, initial.stats);
  const buildings = readBuildings(raw.buildings, initial, upgrades.trash);
  // The coop only exists once the chicken area was bought; keep the flag the
  // single source of truth even if the saved coop flags disagree.
  const coops = readCoops(
    raw.coops,
    initial.coops,
    buildings,
    upgrades.coop,
  ).map((coop) => ({
    ...coop,
    unlocked: buildings.chickenArea && coop.unlocked,
  }));

  return {
    ...initial,
    upgrades,
    purchases,
    automation: readAutomation(raw.automation),
    employees: seedEmployeesForGrid(
      readEmployees(raw.employees, initial.employees, upgrades),
      initial.employees,
    ),
    purchaseBanks: readPurchaseBanks(raw.purchaseBanks),
    purchaseDwell: null,
    coins: roundCurrency(readFinite(raw.coins)),
    gameOver: raw.gameOver === true,
    dataCenterLevel: clampInt(
      raw.dataCenterLevel,
      0,
      economyConfig.dataCenter.maxLevel,
    ),
    cheats: readCheats(raw.cheats),
    elapsed,
    timeOfDay,
    day,
    rngState:
      typeof raw.rngState === 'number' && Number.isFinite(raw.rngState)
        ? raw.rngState >>> 0
        : worldConfig.initialRngSeed,
    islandSeed:
      typeof raw.islandSeed === 'number' &&
      Number.isFinite(raw.islandSeed) &&
      raw.islandSeed >= 0
        ? raw.islandSeed >>> 0
        : worldConfig.defaultIslandSeed,
    loans: readLoans(raw.loans),
    explosions: readExplosions(raw.explosions),
    accounting: readAccounting(raw.accounting),
    lamps: readLamps(raw.lamps, initial.lamps),
    pondFeed: readPondFeed(raw.pondFeed),
    marketingRemaining: readNonNegative(raw.marketingRemaining),
    requestTruckCooldown: Math.min(
      readNonNegative(raw.requestTruckCooldown),
      clockConfig.dayLengthSeconds / 2,
    ),
    stats,
    statsHistory: readStatsHistory(raw.statsHistory, stats, elapsed),
    goalsCompleted: clampInt(raw.goalsCompleted, 0, TOTAL_GOALS),
    coops,
    weasels: [],
    // The dog is transient like the crew: a save load parks it home.
    dog: createDogState(),
    nextWeaselTimer:
      raw.nextWeaselTimer === undefined
        ? initial.nextWeaselTimer
        : readNonNegative(raw.nextWeaselTimer),
    nextWeaselId: Math.max(
      initial.nextWeaselId,
      clampInt(raw.nextWeaselId, 1, 999999),
    ),
    // The UFO is transient like weasels: never resume a mid-air saucer from a
    // save. The per-night schedule and id counter persist with defaults.
    ufo: null,
    nextUfoTimer:
      raw.nextUfoTimer === undefined
        ? initial.nextUfoTimer
        : Math.min(
            readNonNegative(raw.nextUfoTimer),
            ufoConfig.delayMaxSeconds,
          ),
    ufoNightDay: readNonNegative(raw.ufoNightDay),
    nextUfoId: Math.max(initial.nextUfoId, clampInt(raw.nextUfoId, 1, 999999)),
    kitchen: readKitchen(raw.kitchen, derived, initial.kitchen),
    buildings,
    market: isRecord(raw.market)
      ? {
          ...initial.market,
          nextCustomerTimer: readNonNegative(raw.market.nextCustomerTimer),
          nextCustomerId: Math.max(
            initial.market.nextCustomerId,
            clampInt(raw.market.nextCustomerId, 1, 999999),
          ),
          customers: reseedCustomers(
            readCustomers(raw.market.customers, initial, derived),
          ),
          stand: clampStand(
            readStand(raw.market.stand, initial),
            derived.queueStandCapacity,
          ),
        }
      : initial.market,
    // Transient world coordinates are re-seeded for the tile-grid map so a
    // save can never place the worker, truck or customers inside building
    // footprints. The truck's simulated load is not transient: workers
    // already spent carrying capacity on it, so keep its raw/cooked split and
    // let the next arrival pay it out.
    truck: {
      ...initial.truck,
      ...readTruckLoad(raw.truck),
    },
    // Ambient traffic is transient world state, like the truck's position:
    // reseed the seeded car pool rather than trusting save-supplied positions.
    traffic: { ...initial.traffic },
    worker: isRecord(raw.worker)
      ? {
          ...initial.worker,
          x: FARM_LAYOUT.playerSpawn.x,
          z: FARM_LAYOUT.playerSpawn.z,
          facing: readCoordinate(raw.worker.facing),
          handPickTimer: 0,
          handPickTarget: -1,
          carriedRaw: readNonNegative(raw.worker.carriedRaw),
          carriedCooked: readNonNegative(raw.worker.carriedCooked),
          carriedRotten: readNonNegative(raw.worker.carriedRotten),
          carriedRotTimer: Math.min(
            readNonNegative(raw.worker.carriedRotTimer),
            economyConfig.rot.eggSeconds,
          ),
          carriedWheat: readNonNegative(raw.worker.carriedWheat),
          carriedMilk: readNonNegative(raw.worker.carriedMilk),
        }
      : initial.worker,
  };
}
