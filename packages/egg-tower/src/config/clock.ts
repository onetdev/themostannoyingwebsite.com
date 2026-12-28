export const clockConfig = {
  /** Real seconds for one full in-game day (dawn -> next dawn). */
  dayLengthSeconds: 240,
  /** Normalized time-of-day keyframes: 0 = midnight, 0.25 = dawn, 0.5 = noon, 0.75 = dusk. */
  phases: {
    midnight: 0,
    dawn: 0.25,
    noon: 0.5,
    dusk: 0.75,
    /** Night runs from nightStart through midnight to nightEnd. */
    nightStart: 0.75,
    nightEnd: 0.25,
    /** Morning ends and noon begins at this time-of-day. */
    morningEnd: 0.4,
    /** Noon ends and dusk begins at this time-of-day. */
    noonEnd: 0.6,
  },
  /** Longest simulation step (seconds); larger frame deltas are clamped. */
  maxStepSeconds: 0.1,
};
