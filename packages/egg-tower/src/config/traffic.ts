/**
 * Traffic behavior tunables shared by ambient cars, the pickup truck's road
 * legs and the traffic renderer's motion rules. Presentation-only keys (pool
 * size, edge scale) stay in `renderConfig`.
 */
export const trafficConfig = {
  /** Shared road cruise speed (world units/second): cars + truck road legs. */
  speed: 3.4,
  /** Number of ambient cars in the simulated pool (and rendered views). */
  carPoolSize: 4,
  /** Half car length inset from the road end so cars stay on the island. */
  edgeInset: 0.85,
  /** Palette variant roll range for ambient cars. */
  carColorCount: 5,
  /**
   * Car body box (render model at `CAR_MODEL_SCALE` 1.3x for the 2+2-cell road:
   * base 1.6 x 0.82) used for bumper gaps, blockers and collision checks.
   */
  carLength: 2.08,
  carWidth: 1.066,
  /** Staggered entry delays so cars don't spawn on top of each other. */
  minDelay: 0.6,
  maxDelay: 3.5,
  /** Car-following easing: stop band and free-flow band (bumper gaps). */
  followMinGap: 1.2,
  followStopBuffer: 0.08,
  followComfortGap: 3.5,
  /** Safety margin around the truck's blocking footprint. */
  truckBlockerMargin: 0.55,
  /** Block both lanes while the truck maneuvers within this gate X radius. */
  gateManeuverRadius: 6,
  /** Maximum active ambient cars at night (day uses the full pool). */
  nightMaxCars: 2,
} as const;
