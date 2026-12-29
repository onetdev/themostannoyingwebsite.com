export const weaselsConfig = {
  /** Seconds before the first nocturnal weasel raid. */
  firstIntervalSeconds: 30,
  minIntervalSeconds: 25,
  maxIntervalSeconds: 50,
  maxActive: 2,
  /** Hens a coop keeps safe from weasels at baseline (the last hen). */
  baseProtectedHens: 1,
  /** Seconds the hole opens and the weasel climbs out. */
  digSeconds: 1.1,
  /** Seconds the weasel grabs the hen and pulls it down into the hole. */
  grabSeconds: 0.9,
  /** Seconds the weasel ducks back down and the hole closes. */
  retreatSeconds: 0.8,
};
