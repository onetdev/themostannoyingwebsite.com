export const ufoConfig = {
  /** Night schedule window (seconds after the first night tick) for the visit. */
  delayMinSeconds: 10,
  delayMaxSeconds: 80,
  /** Cows the cattle area keeps safe from the saucer (more than one must remain). */
  protectedCows: 1,
  /** Seconds the saucer glides in from off-island to its hover point. */
  arriveSeconds: 2.2,
  /** Seconds the blue beam stays on and lifts the cow. */
  beamSeconds: 2.6,
  /** Seconds the saucer climbs away after the abduction. */
  leaveSeconds: 2.2,
  /** Hover height above the cow slot in world units. */
  altitude: 4.6,
  /** Additive translucent blue beam appearance. */
  beamColor: '#7fd8ff',
  beamOpacity: 0.34,
};
