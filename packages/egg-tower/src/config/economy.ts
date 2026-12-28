export const economyConfig = {
  /** Starting wallet: covers the barn plot and the scythe for a debt-free start. */
  starterCash: 50,
  /** Consecutive negative days before the farm goes game over. */
  negativeStreakDays: 3,
  /** Maximum loans that can be stacked per run. */
  maxLoans: 3,
  /** Payout multiplier for star-customer orders. */
  starBonusMultiplier: 2,

  /** Base-only sale prices (no market/kitchen/worker multipliers). */
  prices: {
    rawEgg: 3,
    cookedEgg: 7,
    bread: 14,
    milk: 6,
    cheese: 18,
    butter: 11,
  },

  marketing: {
    cost: 45,
    /** Campaign duration in seconds. */
    durationSeconds: 60,
    /** Star-customer chance bonus while a campaign is active. */
    starChanceBonus: 0.12,
    /** Extra customer order size while a campaign is active. */
    orderBonus: 2,
  },

  rot: {
    /** Seconds before one fresh unit spoils. */
    eggSeconds: 120,
    /** Rot speed reduction per cold-cellar level. */
    coldCellarReductionPerLevel: 0.15,
    /** Lowest rot-speed multiplier cold storage can reach. */
    minMultiplier: 0.4,
  },

  /** Standing on a purchase pad transfers wallet cash into its bank. */
  purchaseBank: {
    /** Base dollar-per-second top-up rate. */
    baseRate: 12,
    /** Extra rate per worker level (currently flat). */
    ratePerWorkerLevel: 0,
    /** Seconds of standing on the pad before the bank starts filling. */
    dwellSeconds: 0.666,
    /** Ramp added per active second after the dwell. */
    rampPerSecond: 0.25,
    /** Upper bound of the ramp multiplier. */
    rampMaxMultiplier: 2.5,
    /** Any affordable purchase completes within this many seconds on the pad. */
    maxCompleteSeconds: 3,
  },

  dataCenter: {
    maxLevel: 5,
    baseCost: 3_000,
    costGrowth: 2,
    /** Each built data-center block adds this fraction to every sale. */
    priceMultiplierPerLevel: 0.1,
  },
};
