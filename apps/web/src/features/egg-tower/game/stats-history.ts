export const STAT_HISTORY_SAMPLE_SECONDS = 60;
export const STAT_HISTORY_WINDOW_SECONDS = 60 * 60;
export const STAT_HISTORY_MAX_STEPS =
  STAT_HISTORY_WINDOW_SECONDS / STAT_HISTORY_SAMPLE_SECONDS;

/**
 * Counters tracked in the rolling production history, in packed tuple order.
 * Eggs come first so legacy four-value histories can be expanded to the
 * current shape by appending zero milk counters.
 */
export const STAT_HISTORY_COUNTERS = [
  'eggsLaid',
  'eggsCollected',
  'eggsCooked',
  'eggsSold',
  'milkProduced',
  'milkCollected',
  'milkChurned',
  'milkSold',
] as const;
export type StatHistoryCounter = (typeof STAT_HISTORY_COUNTERS)[number];

export const EGG_HISTORY_COUNTERS = [
  'eggsLaid',
  'eggsCollected',
  'eggsCooked',
  'eggsSold',
] as const satisfies readonly StatHistoryCounter[];

export const MILK_HISTORY_COUNTERS = [
  'milkProduced',
  'milkCollected',
  'milkChurned',
  'milkSold',
] as const satisfies readonly StatHistoryCounter[];

export const STAT_HISTORY_TOTALS_LENGTH = STAT_HISTORY_COUNTERS.length;
export const LEGACY_STAT_HISTORY_TOTALS_LENGTH = 4;

export type StatHistoryTotals = [
  eggsLaid: number,
  eggsCollected: number,
  eggsCooked: number,
  eggsSold: number,
  milkProduced: number,
  milkCollected: number,
  milkChurned: number,
  milkSold: number,
];

export interface StatSnapshot {
  /** Simulation second this cumulative reading represents. */
  at: number;
  eggsLaid: number;
  eggsCollected: number;
  eggsCooked: number;
  eggsSold: number;
  milkProduced: number;
  milkCollected: number;
  milkChurned: number;
  milkSold: number;
}

type FunnelCounters = Pick<StatSnapshot, StatHistoryCounter>;

export interface StoredStatHistory {
  /** Simulation second of the baseline reading. */
  from: number;
  /** Cumulative totals at `from`, in egg then milk order. */
  base: StatHistoryTotals;
  /** Per-minute increments for each subsequent sample. */
  steps: StatHistoryTotals[];
}

/**
 * Packed history as found in stored saves. Older saves only carry the four
 * egg counters; `decodeStatHistory` and `normalizeStatHistoryTotals` expand
 * them to the current eight-counter shape with zero milk counters.
 */
export interface RawStoredStatHistory {
  from: number;
  base: readonly number[];
  steps: readonly (readonly number[])[];
}

export type StatHistoryProjection = { at: number } & Partial<
  Record<StatHistoryCounter, number>
>;

function zeroTotals(): StatHistoryTotals {
  return STAT_HISTORY_COUNTERS.map(() => 0) as StatHistoryTotals;
}

function totalsOf(stats: FunnelCounters): StatHistoryTotals {
  return [
    stats.eggsLaid,
    stats.eggsCollected,
    stats.eggsCooked,
    stats.eggsSold,
    stats.milkProduced,
    stats.milkCollected,
    stats.milkChurned,
    stats.milkSold,
  ];
}

function toSnapshot(at: number, totals: StatHistoryTotals): StatSnapshot {
  return {
    at,
    eggsLaid: totals[0],
    eggsCollected: totals[1],
    eggsCooked: totals[2],
    eggsSold: totals[3],
    milkProduced: totals[4],
    milkCollected: totals[5],
    milkChurned: totals[6],
    milkSold: totals[7],
  };
}

function combineTotals(
  a: StatHistoryTotals,
  b: StatHistoryTotals,
  sign: 1 | -1,
): StatHistoryTotals {
  return a.map((value, index) => value + sign * b[index]) as StatHistoryTotals;
}

/**
 * Validates and expands a packed totals tuple. Only the legacy four-value egg
 * shape and the current eight-value shape are accepted; missing milk entries
 * are filled with zeros and malformed values reject the whole tuple.
 */
export function normalizeStatHistoryTotals(
  values: readonly unknown[],
): StatHistoryTotals | null {
  const isLegacy = values.length === LEGACY_STAT_HISTORY_TOTALS_LENGTH;
  if (!isLegacy && values.length !== STAT_HISTORY_TOTALS_LENGTH) {
    return null;
  }
  const totals = zeroTotals();
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      return null;
    }
    totals[index] = value;
  }
  return totals;
}

function totalsFromRaw(values: readonly number[]): StatHistoryTotals {
  return STAT_HISTORY_COUNTERS.map((_, index) => {
    const value = values[index];
    return typeof value === 'number' && Number.isFinite(value) && value >= 0
      ? value
      : 0;
  }) as StatHistoryTotals;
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
      base: zeroTotals(),
      steps: [],
    };
  }

  const steps: StatHistoryTotals[] = [];
  let previous = totalsOf(first);
  for (const sample of history.slice(1)) {
    const current = totalsOf(sample);
    steps.push(combineTotals(current, previous, -1));
    previous = current;
  }

  return {
    from: first.at,
    base: totalsOf(first),
    steps,
  };
}

/**
 * Expands a packed history back into cumulative displays. Both the legacy
 * four-value shape and the current eight-value shape are accepted.
 */
export function decodeStatHistory(
  stored: StoredStatHistory | RawStoredStatHistory,
): StatSnapshot[] {
  const base = totalsFromRaw(stored.base);
  const history: StatSnapshot[] = [toSnapshot(stored.from, base)];
  let totals = base;
  for (const [index, rawStep] of stored.steps.entries()) {
    totals = combineTotals(totals, totalsFromRaw(rawStep), 1);
    history.push(
      toSnapshot(
        stored.from + STAT_HISTORY_SAMPLE_SECONDS * (index + 1),
        totals,
      ),
    );
  }
  return history;
}

function pickCounters(
  sample: StatSnapshot,
  keys: readonly StatHistoryCounter[],
): Partial<Record<StatHistoryCounter, number>> {
  const counters: Partial<Record<StatHistoryCounter, number>> = {};
  for (const key of keys) {
    counters[key] = sample[key];
  }
  return counters;
}

/**
 * Projects selected cumulative counters from snapshots into chart-ready rows.
 * Pure helper for UI charts (egg and milk series) over the rolling window.
 */
export function projectStatHistory(
  history: readonly StatSnapshot[],
  keys: readonly StatHistoryCounter[] = STAT_HISTORY_COUNTERS,
): StatHistoryProjection[] {
  return history.map((sample) => ({
    at: sample.at,
    ...pickCounters(sample, keys),
  }));
}
