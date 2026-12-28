export const economyConfig = {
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
};
