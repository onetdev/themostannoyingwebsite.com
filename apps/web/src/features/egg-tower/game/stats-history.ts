export const STAT_HISTORY_SAMPLE_SECONDS = 60;
export const STAT_HISTORY_WINDOW_SECONDS = 60 * 60;
export const STAT_HISTORY_MAX_STEPS =
  STAT_HISTORY_WINDOW_SECONDS / STAT_HISTORY_SAMPLE_SECONDS;

export type StatHistoryTotals = [
  eggsLaid: number,
  eggsCollected: number,
  eggsCooked: number,
  eggsSold: number,
];

export interface StatSnapshot {
  /** Simulation second this cumulative reading represents. */
  at: number;
  eggsLaid: number;
  eggsCollected: number;
  eggsCooked: number;
  eggsSold: number;
}

type FunnelCounters = Pick<
  StatSnapshot,
  'eggsLaid' | 'eggsCollected' | 'eggsCooked' | 'eggsSold'
>;

export interface StoredStatHistory {
  /** Simulation second of the baseline reading. */
  from: number;
  /** Cumulative totals at `from`, in laid/collected/cooked/sold order. */
  base: StatHistoryTotals;
  /** Per-minute increments for each subsequent sample. */
  steps: StatHistoryTotals[];
}

function totalsOf(stats: FunnelCounters): StatHistoryTotals {
  return [
    stats.eggsLaid,
    stats.eggsCollected,
    stats.eggsCooked,
    stats.eggsSold,
  ];
}

function toSnapshot(at: number, totals: StatHistoryTotals): StatSnapshot {
  const [eggsLaid, eggsCollected, eggsCooked, eggsSold] = totals;
  return { at, eggsLaid, eggsCollected, eggsCooked, eggsSold };
}

/** Creates an opening sample aligned to the minute boundary containing `elapsed`. */
export function createStatHistory(
  stats: FunnelCounters,
  elapsed = 0,
): StatSnapshot[] {
  const at =
    Math.floor(Math.max(0, elapsed) / STAT_HISTORY_SAMPLE_SECONDS) *
    STAT_HISTORY_SAMPLE_SECONDS;
  return [toSnapshot(at, totalsOf(stats))];
}

function minuteBoundary(elapsed: number): number {
  return Math.floor(elapsed / STAT_HISTORY_SAMPLE_SECONDS);
}

/**
 * Appends a cumulative reading whenever simulation time crosses a minute
 * boundary. A long frame jump records the current totals once at the latest
 * boundary instead of inventing intermediate readings.
 */
export function recordStatHistory(
  history: readonly StatSnapshot[],
  elapsed: number,
  stats: FunnelCounters,
): StatSnapshot[] {
  const boundary = minuteBoundary(elapsed);
  const last = history[history.length - 1];
  if (last && boundary <= minuteBoundary(last.at)) {
    return history as StatSnapshot[];
  }

  const at = boundary * STAT_HISTORY_SAMPLE_SECONDS;
  const next = [...history, toSnapshot(at, totalsOf(stats))];
  // A baseline plus max steps is one full rolling hour of samples.
  const maxSamples = STAT_HISTORY_MAX_STEPS + 1;
  return next.length > maxSamples ? next.slice(-maxSamples) : next;
}

/** Packs a decoded history into a baseline and per-sample increments. */
export function encodeStatHistory(
  history: readonly StatSnapshot[],
): StoredStatHistory {
  const [first] = history;
  if (!first) {
    return {
      from: 0,
      base: [0, 0, 0, 0],
      steps: [],
    };
  }

  const steps: StatHistoryTotals[] = [];
  let previous = totalsOf(first);
  for (const sample of history.slice(1)) {
    const current = totalsOf(sample);
    steps.push([
      current[0] - previous[0],
      current[1] - previous[1],
      current[2] - previous[2],
      current[3] - previous[3],
    ]);
    previous = current;
  }

  return {
    from: first.at,
    base: totalsOf(first),
    steps,
  };
}

/** Expands a packed history back into cumulative displays. */
export function decodeStatHistory(stored: StoredStatHistory): StatSnapshot[] {
  const history: StatSnapshot[] = [toSnapshot(stored.from, stored.base)];
  let totals = [...stored.base] as StatHistoryTotals;
  for (const [index, step] of stored.steps.entries()) {
    totals = [
      totals[0] + step[0],
      totals[1] + step[1],
      totals[2] + step[2],
      totals[3] + step[3],
    ];
    history.push(
      toSnapshot(
        stored.from + STAT_HISTORY_SAMPLE_SECONDS * (index + 1),
        totals,
      ),
    );
  }
  return history;
}
