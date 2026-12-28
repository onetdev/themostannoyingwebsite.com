/**
 * Central tunables for Egg Tower.
 *
 * This file is the single source of truth for gameplay balance, simulation
 * reach/timing, world seeds, persistence, UI cadence and render/camera
 * settings. Map geometry (tile placements, colliders, pad positions), authored
 * content tables (upgrades, automation, loans, goals, music), audio gains and
 * per-actor render polish stay in their own modules.
 *
 * Existing modules re-export these values under their historical names, so
 * changing a number here updates the live game and the public helpers together.
 */

export const EGG_TOWER_CONFIG = {
  // ── Clock / game speed ────────────────────────────────────────────────
  clock: {
    dayLengthSeconds: 240,
    midnight: 0,
    dawn: 0.25,
    noon: 0.5,
    dusk: 0.75,
    nightStart: 0.75,
    nightEnd: 0.25,
    morningEnd: 0.4,
    noonEnd: 0.6,
    maxStepSeconds: 0.1,
    speedLevels: [1, 2, 3] as const,
  },

  // ── Economy: prices, rates, capacities ────────────────────────────────
  economy: {
    starterCash: 50,
    negativeStreakDays: 3,

    // One-time building / tool prices
    barnPlotCost: 25,
    chickenAreaCost: 20,
    scytheCost: 10,
    bakeryCost: 180,
    coldCellarCost: 70,
    wellCost: 60,
    dogHouseCost: 80,
    pierCost: 90,
    duckCost: 60,
    fishCost: 70,
    requestTruckCost: 50,
    lampPrice: 40,
    dairyCost: 240,
    dairyNextLevelIncrement: 80,
    cowPrice: 60,
    maxCows: 4,
    henCost: 15,
    marketingCost: 45,
    marketingDurationSeconds: 60,

    // Coop / hens
    layIntervalSeconds: 90,
    coopBaseCapacity: 6,
    coopCapacityPerLevel: 6,
    henBaseCapacity: 4,
    henCapacityPerLevel: 4,

    // Silo
    siloBaseCapacity: 12,
    siloCapacityPerLevel: 12,
    siloMaxLevel: 3,
    siloUpgradeCosts: [27, 65] as const,

    // Trash
    trashBaseCapacity: 5,
    trashCapacityPerLevel: 5,
    trashMaxLevel: 3,

    // Storage pad tiers
    storageTierCosts: [35, 63] as const,
    storageBaseCost: 35,
    storageCostGrowth: 1.8,
    breadStorageCapacityPerTier: 4,

    // Kitchen
    kitchenMaxLevel: 3,
    kitchenBaseBatch: 1,
    kitchenBatchPerLevel: 4,
    kitchenBaseCookDurationSeconds: 2.5,
    kitchenCookDurationPerLevel: 0.7,
    kitchenBaseRawCapacity: 8,
    kitchenCapacityPerLevel: 8,
    maxRecipeBatches: 8,

    // Bakery / dairy goods
    flourMillSeconds: 4,
    breadBakeSeconds: 6,
    breadPrice: 14,
    flourCapacity: 8,
    breadCapacity: 8,
    milkPrice: 6,
    cheesePrice: 18,
    cheeseChurnSeconds: 8,
    butterPrice: 11,
    butterChurnSeconds: 5,
    dairyProductCapacity: 10,

    // Cattle / dairy
    dairyBaseCapacity: 8,
    dairyCapacityPerLevel: 4,
    dairyMaxLevel: 3,
    dairyFillIntervalSeconds: 4,
    milkIntervalSeconds: 45,

    // Eggs / goods base prices
    rawEggPrice: 3,
    cookedEggPrice: 7,
    starBonusMultiplier: 2,

    // Upgrade tracks
    newUpgradeMaxLevel: 3,
    coopUpgradeMaxLevel: 3,

    // Employee / worker base stats
    workerCapacity: 8,
    workerMoveSpeed: 4.2,
    employeeBaseCapacity: 4,
    employeeBaseSpeed: 3.4,

    // Marketing effect
    marketingStarChanceBonus: 0.12,
    marketingOrderBonus: 2,

    // Rot
    eggRotSeconds: 120,
    coldCellarRotReductionPerLevel: 0.15,
    minRotMultiplier: 0.4,

    // Purchase banking
    purchaseBankBaseRate: 12,
    purchaseBankRatePerWorkerLevel: 0,
    purchaseDwellSeconds: 0.666,
    purchaseBankRampPerSecond: 0.25,
    purchaseBankRampMaxMultiplier: 2.5,
    purchaseMaxCompleteSeconds: 3,

    // Data center
    dataCenterMaxLevel: 5,
    dataCenterBaseCost: 3_000,
    dataCenterCostGrowth: 2,
    dataCenterPriceMultiplierPerLevel: 0.1,

    // Loans
    maxLoans: 3,
  },

  // ── Wheat / farm loop ─────────────────────────────────────────────────
  farm: {
    wheatClumpRegrowSeconds: 35,
    wheatBaseYield: 1,
    wheatPerCut: 2,
    wheatHandPickSeconds: 2.5,
    wheatHandPickYield: 1,
    wheatFeedPerHenPerSecond: 1 / 30,
    wheatWorkerSpeedFactor: 0.5,
    cowFeedPerSecond: 1 / 30,

    // Well modifiers
    wellWheatYieldBonus: 1,
    wellRegrowMultiplier: 0.85,
    wellHandPickMultiplier: 0.8,

    // Pond feeding
    pondFeedRadius: 1.2,
    pondFeedDwellSeconds: 0.9,
    pondFeedCooldownSeconds: 2.5,
    pondFeedCrumbCount: 6,
  },

  // ── Customers / queue / market ────────────────────────────────────────
  customers: {
    demand: 2,
    patienceSeconds: 24,
    spawnMinSeconds: 2,
    spawnMaxSeconds: 3.6,
    queueCapacity: 3,
    queueStandCapacity: 6,
    queueSlots: 7,
    starChance: 0.18,
    colorCount: 4,
    walkSpeed: 2.4,
    arriveDistance: 0.08,
    maxRendered: 16,
  },

  // ── Pickup truck ──────────────────────────────────────────────────────
  truck: {
    capacity: 40,
    firstDelaySeconds: 10,
    arrivalIntervalMin: 55,
    arrivalIntervalMax: 80,
    parkSeconds: 1.2,
    maxWaitSeconds: 45,
    rawPrice: 1.1,
    cookedPrice: 1.7,
    loadRadius: 2.3,
    loadPerSecond: 6,
    driveSpeed: 5.2,
    lookAheadExtra: 0.6,
  },

  // ── Weasels ───────────────────────────────────────────────────────────
  weasels: {
    firstIntervalSeconds: 30,
    minIntervalSeconds: 25,
    maxIntervalSeconds: 50,
    maxActive: 2,
    baseProtectedHens: 2,
    digSeconds: 1.1,
    grabSeconds: 0.9,
    retreatSeconds: 0.8,
  },

  // ── Simulation reach / movement ───────────────────────────────────────
  simulation: {
    workerRadius: 0.35,
    workerFenceClearance: 0.35,
    lampCentreHalf: 0.25,
    interactionRadius: {
      coop: 1.9,
      kitchen: 2.8,
      market: 2.2,
    },
    trashInteractionRadius: 2.2,
    wheatCutRadius: 0.75,
    siloDepositRadius: 1.8,
    dairyCollectRadius: 1.9,
    barnDeliveryRadius: 2.4,
    barnInteractionRadius: 3.4,
    navSampleStep: 0.06,
    pathMargin: 0.08,
    nearestWalkableRadius: 4,
    moveTowardEpsilon: 0.0001,

    // Employees
    employeeArriveDistance: 0.12,
    employeePickupRadius: 0.2,
    employeeActionPauseSeconds: 0.25,
    employeeWaypointEpsilon: 0.05,
    employeeMaxPathSteps: 8,
    harvesterMinLevel: 2,
    harvesterBonusCapacity: 8,
    harvesterSpeedMultiplier: 1.15,
    harvesterSoftSeparationRadius: 0.55,
    harvesterSoftSeparationPush: 0.25,

    // Cat
    catGoalAttempts: 6,
    catSitSecondsMin: 1.5,
    catSitSecondsMax: 4,
    catRunChance: 0.3,
    catWalkSpeedMultiplier: 0.6,
    catRunSpeedMultiplier: 1.6,
    catGoalMargin: 1,
  },

  // ── World seeds / generation ──────────────────────────────────────────
  world: {
    defaultIslandSeed: 0x5eed1234,
    initialRngSeed: 0x1a2b3c4d,
    apronPlantChance: 0.5,
    apronTreeChance: 0.12,
  },

  // ── Persistence / storage ─────────────────────────────────────────────
  persistence: {
    saveKey: 'egg-tower-save-v7',
    saveVersion: 7 as const,
    statHistorySampleSeconds: 60,
    statHistoryWindowSeconds: 60 * 60,
  },

  // ── UI timing / layout ────────────────────────────────────────────────
  ui: {
    hudUpdateIntervalMs: 120,
    persistIntervalMs: 1_000,
    preloadSafetyTimeoutMs: 8_000,
    debugFpsSampleIntervalMs: 500,
    maxFeedEntries: 3,
    frame: {
      minAspect: 4 / 5,
      maxAspect: 16 / 9,
      bottomMargin: 24,
      minHeight: 240,
    },
  },

  // ── Rendering / camera ────────────────────────────────────────────────
  render: {
    glb: {
      basePath: '/assets/egg-tower/models',
      version: '14',
    },
    camera: {
      isoPitch: Math.atan(1 / Math.SQRT2),
      near: 0.1,
      far: 320,
      orbitHeight: 26,
      focusHeight: 0.6,
      followSpeed: 6,
      defaultVisibleCells: 14,
      minVisibleCells: 6,
      yawSnapSeconds: 0.3,
      zoomSmoothSpeed: 9,
      baseYaw: -Math.PI / 4,
      billboardPitch: -Math.atan(1 / Math.SQRT2),
    },
    shadow: {
      casterHeight: 7,
      lightDistance: 120,
      frustumMargin: 4,
    },
    controls: {
      wheelZoomSensitivity: 0.0006,
      wheelDeltaClamp: 240,
      keyZoomStep: 1.07,
      dragRotateThreshold: 60,
    },
    world: {
      groundWidth: 76,
      groundDepth: 64,
      islandHeight: 2,
      islandLipDepth: 0.18,
      skyDomeRadius: 180,
      waterMargin: 80,
    },
    atlas: {
      tileSize: 256,
      columns: 6,
      rows: 3,
    },
    traffic: {
      carColorCount: 5,
      carPoolSize: 4,
      minSpeed: 2.4,
      maxSpeed: 4.4,
      minDelay: 0.6,
      maxDelay: 3.5,
      edgeOvershoot: 2,
    },
  },
};
