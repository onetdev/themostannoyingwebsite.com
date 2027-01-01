export const persistenceConfig = {
  saveKey: 'egg-tower-save',
  saveVersion: 8 as const,
  /** Seconds between rolling stat-history samples. */
  statHistorySampleSeconds: 60,
  /** Rolling history window in simulated seconds. */
  statHistoryWindowSeconds: 60 * 60,
};
