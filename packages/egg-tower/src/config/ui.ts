export const uiConfig = {
  /** HUD snapshot refresh cadence. */
  hudUpdateIntervalMs: 120,
  /** How often the transient simulation commits to persistent storage. */
  persistIntervalMs: 1_000,
  /** Safety timeout that releases the loading screen if preload stalls. */
  preloadSafetyTimeoutMs: 8_000,
  debugFpsSampleIntervalMs: 500,
  /** Session-only event history ring buffer size (the newest entry shows in the pill). */
  maxFeedEntries: 100,
  frame: {
    minAspect: 4 / 5,
    maxAspect: 16 / 9,
    bottomMargin: 24,
    minHeight: 240,
  },
};
