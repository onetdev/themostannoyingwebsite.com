import {
  COOP_PLOT_COSTS,
  FARM_LAYOUT,
  getDerivedStats,
  LOAN_PRINCIPAL,
  WEASEL_FIRST_INTERVAL,
} from './config';
import { INITIAL_RNG_SEED } from './rng';
import { createQueueCustomer } from './sim-customers';
import { createEmployees } from './sim-employees';
import type { GameState } from './types';

const STARTING_HENS = 2;
const STARTING_COINS = 0;

export function createInitialState(): GameState {
  const upgrades = { worker: 1, market: 1, kitchen: 1, queue: 1 };
  const derived = getDerivedStats(upgrades);

  return {
    version: 2,
    elapsed: 0,
    coins: STARTING_COINS,
    gameOver: false,
    skyscraperLevel: 0,
    cheats: { godMode: false, debugPaths: false, cheated: false },
    rngState: INITIAL_RNG_SEED,
    upgrades,
    automation: {
      autoCollector: false,
      autoCook: false,
      marketRunner: false,
    },
    employees: createEmployees(),
    purchaseBanks: {},
    purchaseDwell: null,
    loan: {
      remaining: LOAN_PRINCIPAL,
      paid: 0,
      milestonesReached: 0,
    },
    accounting: {
      timer: 0,
      feedUnpaid: false,
      payrollUnpaid: false,
      negativeStreak: 0,
    },
    weasels: [],
    nextWeaselTimer: WEASEL_FIRST_INTERVAL,
    nextWeaselId: 1,
    coops: FARM_LAYOUT.coops.map((coop, index) => ({
      id: coop.id,
      x: coop.x,
      z: coop.z,
      unlocked: COOP_PLOT_COSTS[index] === 0,
      hens: index === 0 ? STARTING_HENS : 0,
      eggs: index === 0 ? 1 : 0,
      layTimer: 0,
      bank: 0,
      quotaLevel: 1,
      quotaBank: 0,
      storageLevel: 1,
      storageBank: 0,
    })),
    kitchen: {
      raw: 0,
      cooked: 0,
      cookTimer: 0,
    },
    market: {
      x: FARM_LAYOUT.market.x,
      z: FARM_LAYOUT.market.z,
      customers: [
        createQueueCustomer({
          id: 1,
          colorIndex: 0,
          isStar: false,
          derived,
          phase: 'waiting',
          slotIndex: 0,
        }),
      ],
      stand: { raw: 0, cooked: 0 },
      nextCustomerTimer: derived.customerSpawnMin,
      nextCustomerId: 2,
    },
    worker: {
      x: FARM_LAYOUT.workerStart.x,
      z: FARM_LAYOUT.workerStart.z,
      facing: Math.PI,
      carriedRaw: 0,
      carriedCooked: 0,
      target: null,
      isMoving: false,
    },
    stats: {
      eggsLaid: 0,
      eggsCollected: 0,
      eggsCooked: 0,
      eggsSold: 0,
      coinsEarned: 0,
      upgradesBought: 0,
      customersServed: 0,
      chickensLost: 0,
    },
  };
}
