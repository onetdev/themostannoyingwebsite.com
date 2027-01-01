/**
 * Traffic behavior tunables shared by ambient cars, the pickup truck's road
 * legs and the traffic renderer's motion rules. Presentation-only keys (pool
 * size, edge scale) stay in `renderConfig`.
 */
export const trafficConfig = {
  /** Shared road cruise speed (world units/second): cars + truck road legs. */
  speed: 3.4,
  /** Palette variant roll range for ambient cars. */
  carColorCount: 5,
  /**
   * Car body box (render model scaled 1.3x for the 2+2-cell road) plus the
   * bumper-to-bumper following gaps and truck blocker margins.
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
