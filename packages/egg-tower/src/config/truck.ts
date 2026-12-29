export const truckConfig = {
  capacity: 40,
  firstDelaySeconds: 10,
  arrivalIntervalMin: 55,
  arrivalIntervalMax: 80,
  /** Seconds after the truck parks before the worker can start loading. */
  parkSeconds: 1.2,
  /** Patience window once loading starts before it drives off with a partial load. */
  maxWaitSeconds: 45,
  /** Flat per-egg truck payout (base-only; no market/kitchen/worker bonuses). */
  rawPrice: 1.1,
  cookedPrice: 1.7,
  loadRadius: 2.3,
  loadPerSecond: 6,
  driveSpeed: 5.2,
  /** Extra distance ahead of the truck front scanned for yielding employees. */
  lookAheadExtra: 0.6,
};
