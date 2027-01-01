import { trafficConfig } from './traffic';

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
  /** Cruise speed on the road, shared with ambient traffic. */
  driveSpeed: trafficConfig.speed,
  /** Extra distance ahead of the truck front scanned for yielding employees. */
  lookAheadExtra: 0.6,
  /** Visual/simulated body half-extents (matches the 1.25 x 2.5 truck model). */
  bodyHalfWidth: 0.63,
  bodyHalfLength: 1.25,
  /** Distance west of the gate centre where the truck stops past the gate. */
  overshootDistance: 3.2,
  /** Seconds stopped past the gate with hazards before reversing in. */
  overshootPauseSeconds: 0.45,
  /** Distance before the overshoot stop over which approach speed eases down. */
  approachSlowdownDistance: 4.5,
  /** Minimum fraction of driveSpeed reached at the overshoot stop. */
  approachMinSpeedFactor: 0.35,
  /** Speed while backing in through the 1-lane gate (matches traffic speed). */
  reverseSpeed: trafficConfig.speed,
  /** Road-entry/exit scale distance (in world units) for the pickup truck. */
  edgeScaleDistance: 2.2,
  /** Gate fully open within this 2D distance of the gate centre. */
  gateOpenDistance: 2.0,
  /** Gate swings shut over this extra distance beyond `gateOpenDistance`. */
  gateFadeDistance: 5.0,
};
