export const simulationConfig = {
  worker: {
    radius: 0.35,
    /** Inset from the perimeter fence so the worker never overlaps it. */
    fenceClearance: 0.35,
    capacity: 8,
    moveSpeed: 4.2,
  },

  interaction: {
    coop: 1.9,
    kitchen: 2.8,
    market: 2.2,
    trash: 2.2,
    wheatCut: 0.75,
    siloDeposit: 1.8,
    dairyCollect: 1.9,
    barnDelivery: 2.4,
    barnInteraction: 3.4,
  },

  /** Half-size of the blocked centre of a built lamp post. */
  lampCentreHalf: 0.25,

  navigation: {
    navSampleStep: 0.06,
    pathMargin: 0.08,
    nearestWalkableRadius: 4,
    moveTowardEpsilon: 0.0001,
  },

  employees: {
    arriveDistance: 0.12,
    pickupRadius: 0.2,
    actionPauseSeconds: 0.25,
    waypointEpsilon: 0.05,
    maxPathSteps: 8,
    baseCapacity: 4,
    baseSpeed: 3.4,
    /** Seconds to wait after an unreachable target before re-planning. */
    routeRetrySeconds: 0.75,
    /** Seconds without movement on an active path before the route is dropped. */
    stuckSeconds: 1.5,
  },

  harvester: {
    /** Upgrade-track level that owns the harvester machine (first purchase). */
    minLevel: 2,
    bonusCapacity: 8,
    speedMultiplier: 1.15,
    softSeparationRadius: 0.55,
    softSeparationPush: 0.25,
  },

  cat: {
    goalAttempts: 6,
    sitSecondsMin: 1.5,
    sitSecondsMax: 4,
    runChance: 0.3,
    walkSpeedMultiplier: 0.6,
    runSpeedMultiplier: 1.6,
    goalMargin: 1,
  },

  dog: {
    goalAttempts: 6,
    sitSecondsMin: 1.5,
    sitSecondsMax: 4.5,
    runChance: 0.25,
    walkSpeedMultiplier: 0.7,
    runSpeedMultiplier: 1.5,
    goalMargin: 1,
    /** Cat flees when the dog comes within this many world units. */
    catFleeRadius: 3.5,
    /** The cat stops fleeing once the dog is farther than this away. */
    catSafeRadius: 5,
    /** Seconds the cat keeps fleeing after the dog leaves the flee radius. */
    catFleeCooldownSeconds: 2,
    /** The dog deters weasel raids on a coop within this many tiles of it. */
    weaselDeterRadius: 5,
  },

  /** Crew idle roaming: slow wander legs between pauses when there is no work. */
  idleWander: {
    goalAttempts: 8,
    /** Minimum straight-line distance to make a roam leg worth taking. */
    minDistance: 2,
    pauseSecondsMin: 2,
    pauseSecondsMax: 6,
    walkSpeedMultiplier: 0.45,
    goalMargin: 1,
  },
};
