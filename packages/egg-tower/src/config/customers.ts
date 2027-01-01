export const customersConfig = {
  /** Primary egg demand per order. */
  demand: 2,
  /** Seconds a waiting customer waits before leaving angry. */
  patienceSeconds: 24,
  spawnMinSeconds: 2,
  spawnMaxSeconds: 3.6,
  /** Base chance for a spawned customer to be a star customer. */
  starChance: 0.18,
  colorCount: 4,
  walkSpeed: 2.4,
  arriveDistance: 0.08,
  /** Minimum center-to-center spacing between queued customers. */
  bodyGap: 0.55,
  /** Pool size for rendered customer actors. */
  maxRendered: 16,

  queue: {
    /** Maximum customers in the walking/waiting queue. */
    capacity: 3,
    /** Stock count at which the sales stand is considered full. */
    standCapacity: 6,
    /** Number of queue slot positions along the stand. */
    slots: 7,
  },
};
