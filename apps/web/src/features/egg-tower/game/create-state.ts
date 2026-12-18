import { FARM_LAYOUT, getDerivedStats } from './config';
import { INITIAL_RNG_SEED } from './rng';
import { createQueueCustomer } from './sim-customers';
import type { GameState } from './types';

export function createInitialState(): GameState {
  const upgrades = { coop: 1, worker: 1, market: 1, kitchen: 1, queue: 1 };
  const derived = getDerivedStats(upgrades);

  return {
    version: 1,
    elapsed: 0,
    coins: 0,
    rngState: INITIAL_RNG_SEED,
    upgrades,
    automation: {
      autoCollector: false,
      autoCook: false,
      marketRunner: false,
      collectorTimer: 0,
      runnerTimer: 0,
    },
    coops: FARM_LAYOUT.coops.map((coop, index) => ({
      id: coop.id,
      x: coop.x,
      z: coop.z,
      unlocked: index < derived.activeCoopCount,
      eggs: index < derived.activeCoopCount ? 1 : 0,
      layTimer: 0,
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
      facing: 0,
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
    },
  };
}
