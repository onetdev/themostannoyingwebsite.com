export const buildingsConfig = {
  /** One-time building and tool prices. */
  prices: {
    barnPlot: 25,
    chickenArea: 20,
    scythe: 10,
    bakery: 180,
    coldCellar: 70,
    well: 60,
    dogHouse: 80,
    dog: 60,
    pier: 90,
    duck: 60,
    fish: 70,
    requestTruck: 50,
    lamp: 40,
    dairy: 240,
    /** Increment added to the dairy price when queried for a higher level. */
    dairyNextLevel: 80,
    cow: 60,
    hen: 15,
  },

  coop: {
    layIntervalSeconds: 90,
    /** Egg storage capacity tiers: base 6, then 12 and 18. */
    baseCapacity: 6,
    capacityPerLevel: 6,
    henBaseCapacity: 4,
    henCapacityPerLevel: 4,
  },

  silo: {
    baseCapacity: 12,
    capacityPerLevel: 12,
    maxLevel: 3,
    /** Upgrade costs for silo levels 2 and 3 (index 0 = level 2). */
    upgradeCosts: [27, 65],
  },

  trash: {
    baseCapacity: 5,
    capacityPerLevel: 5,
    maxLevel: 3,
  },

  storage: {
    /** Single-purchase storage tiers: #1 costs 35, #2 costs 63. */
    tierCosts: [35, 63],
    breadCapacityPerTier: 4,
  },

  kitchen: {
    maxLevel: 3,
    baseBatch: 1,
    batchPerLevel: 4,
    baseCookDurationSeconds: 2.5,
    cookDurationPerLevel: 0.7,
    baseRawCapacity: 8,
    capacityPerLevel: 8,
    /** Highest number of recipe batches processed in one cook tick. */
    maxRecipeBatches: 8,
  },

  dairy: {
    baseCapacity: 8,
    capacityPerLevel: 4,
    maxLevel: 3,
    fillIntervalSeconds: 4,
    milkIntervalSeconds: 45,
    maxCows: 4,
    /**
     * Local cow slot positions inside the cattle area (relative to
     * `FARM_LAYOUT.dairy`). The first two match the authored `dairy-l1..l3.glb`
     * cow nodes; the rest are procedural placeholder slots.
     */
    cowSlots: [
      [-0.2, 0.35],
      [0.7, 0.35],
      [-0.65, 0.95],
      [0.75, 0.95],
    ],
    /** Cheese/butter stock capacity. */
    productCapacity: 10,
  },

  upgrades: {
    /** Default max level for upgrade tracks. */
    newMaxLevel: 3,
    coopUpgradeMaxLevel: 3,
  },
};
