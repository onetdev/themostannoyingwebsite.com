export const clockConfig = {
  dayLengthSeconds: 240,
  midnight: 0,
  dawn: 0.25,
  noon: 0.5,
  dusk: 0.75,
  nightStart: 0.75,
  nightEnd: 0.25,
  morningEnd: 0.4,
  noonEnd: 0.6,
  maxStepSeconds: 0.1,
  speedLevels: [1, 2, 3] as const,
};
