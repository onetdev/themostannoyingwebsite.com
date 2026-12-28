export const persistenceConfig = {
  saveKey: 'egg-tower-save-v7',
  saveVersion: 7 as const,
  /** Seconds between rolling stat-history samples. */
  statHistorySampleSeconds: 60,
  /** Rolling history window in simulated seconds. */
  statHistoryWindowSeconds: 60 * 60,
};
