export const farmConfig = {
  wheat: {
    clumpRegrowSeconds: 35,
    /** Base yield per harvested clump. */
    baseYield: 1,
    /** Sheaves gained per cut with the scythe. */
    perCut: 2,
    /** Seconds of standing near a mature clump to hand-pick one sheaf without a scythe. */
    handPickSeconds: 2.5,
    handPickYield: 1,
    /** Wheat one hen consumes per second while laying. */
    feedPerHenPerSecond: 1 / 30,
    /** Movement speed multiplier while walking through the wheat field. */
    workerSpeedFactor: 0.5,
  },
  /** Wheat one cow consumes per second while the pasture is producing. */
  cowFeedPerSecond: 1 / 30,

  /** One-level well modifiers (multipliers apply to the base wheat tuning). */
  well: {
    wheatYieldBonus: 1,
    regrowMultiplier: 0.85,
    handPickMultiplier: 0.8,
  },

  /** Pond feeding: one carried wheat per feed, with a dwell and a short cooldown. */
  pond: {
    feedRadius: 1.2,
    feedDwellSeconds: 0.9,
    feedCooldownSeconds: 2.5,
    feedCrumbCount: 6,
  },
};
