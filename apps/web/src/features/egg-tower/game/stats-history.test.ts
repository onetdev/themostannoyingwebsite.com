import {
  createStatHistory,
  decodeStatHistory,
  encodeStatHistory,
  LEGACY_STAT_HISTORY_TOTALS_LENGTH,
  MILK_HISTORY_COUNTERS,
  normalizeStatHistoryTotals,
  projectStatHistory,
  recordStatHistory,
  STAT_HISTORY_COUNTERS,
  STAT_HISTORY_MAX_STEPS,
  STAT_HISTORY_SAMPLE_SECONDS,
  STAT_HISTORY_TOTALS_LENGTH,
  STAT_HISTORY_WINDOW_SECONDS,
} from './stats-history';
import type { GameStats } from './types';

function stats(overrides: Partial<GameStats> = {}): GameStats {
  return {
    eggsLaid: 0,
    eggsCollected: 0,
    eggsCooked: 0,
    eggsSold: 0,
    eggsShipped: 0,
    truckTrips: 0,
    coinsEarned: 0,
    upgradesBought: 0,
    customersServed: 0,
    chickensLost: 0,
    eggsRotten: 0,
    eggsTrashed: 0,
    goodsRotten: 0,
    goodsTrashed: 0,
    customersExploded: 0,
    wheatHarvested: 0,
    breadBaked: 0,
    milkProduced: 0,
    milkCollected: 0,
    milkChurned: 0,
    milkSold: 0,
    cheeseMade: 0,
    butterMade: 0,
    ...overrides,
  };
}

function snapshot(at: number, overrides: Partial<GameStats> = {}) {
  return {
    at,
    eggsLaid: overrides.eggsLaid ?? 0,
    eggsCollected: overrides.eggsCollected ?? 0,
    eggsCooked: overrides.eggsCooked ?? 0,
    eggsSold: overrides.eggsSold ?? 0,
    milkProduced: overrides.milkProduced ?? 0,
    milkCollected: overrides.milkCollected ?? 0,
    milkChurned: overrides.milkChurned ?? 0,
    milkSold: overrides.milkSold ?? 0,
  };
}

describe('egg tower stat history', () => {
  it('starts with a zero-time baseline snapshot', () => {
    expect(createStatHistory(stats())).toEqual([snapshot(0)]);
  });

  it('records only once per minute boundary of simulation time', () => {
    let history = createStatHistory(stats());
    history = recordStatHistory(history, 59.9, stats({ eggsLaid: 5 }));
    expect(history).toHaveLength(1);

    history = recordStatHistory(
      history,
      60,
      stats({ eggsLaid: 10, eggsCollected: 7, eggsCooked: 3, eggsSold: 2 }),
    );
    history = recordStatHistory(history, 119.9, stats({ eggsLaid: 99 }));
    expect(history).toEqual([
      snapshot(0),
      snapshot(60, {
        eggsLaid: 10,
        eggsCollected: 7,
        eggsCooked: 3,
        eggsSold: 2,
      }),
    ]);
  });

  it('tracks milk counters alongside eggs in the rolling history', () => {
    let history = createStatHistory(stats());
    history = recordStatHistory(
      history,
      60,
      stats({
        eggsLaid: 4,
        eggsCollected: 3,
        eggsCooked: 2,
        eggsSold: 1,
        milkProduced: 8,
        milkCollected: 6,
        milkChurned: 3,
        milkSold: 2,
      }),
    );
    expect(history.at(-1)).toEqual(
      snapshot(60, {
        eggsLaid: 4,
        eggsCollected: 3,
        eggsCooked: 2,
        eggsSold: 1,
        milkProduced: 8,
        milkCollected: 6,
        milkChurned: 3,
        milkSold: 2,
      }),
    );
  });

  it('records one reading at the crossed boundary when frames skip minutes', () => {
    let history = createStatHistory(stats());
    history = recordStatHistory(
      history,
      185.4,
      stats({ eggsLaid: 40, eggsCollected: 30, eggsCooked: 20, eggsSold: 10 }),
    );
    expect(history.at(-1)).toEqual(
      snapshot(180, {
        eggsLaid: 40,
        eggsCollected: 30,
        eggsCooked: 20,
        eggsSold: 10,
      }),
    );
  });

  it('rolls off older points so the window covers a full hour', () => {
    let history = createStatHistory(stats());
    for (let minute = 1; minute <= 65; minute += 1) {
      history = recordStatHistory(
        history,
        minute * STAT_HISTORY_SAMPLE_SECONDS,
        stats({ eggsLaid: minute }),
      );
    }
    expect(history).toHaveLength(STAT_HISTORY_MAX_STEPS + 1);
    expect(history[0]?.at).toBe(5 * STAT_HISTORY_SAMPLE_SECONDS);
    expect(history.at(-1)?.at).toBe(
      STAT_HISTORY_WINDOW_SECONDS + 5 * STAT_HISTORY_SAMPLE_SECONDS,
    );
  });

  it('packs egg and milk samples into baseline plus increments and round-trips them', () => {
    const history = [
      snapshot(0),
      snapshot(60, {
        eggsLaid: 12,
        eggsCollected: 10,
        eggsCooked: 6,
        eggsSold: 4,
        milkProduced: 5,
        milkCollected: 4,
        milkChurned: 2,
        milkSold: 1,
      }),
      snapshot(120, {
        eggsLaid: 30,
        eggsCollected: 25,
        eggsCooked: 18,
        eggsSold: 12,
        milkProduced: 9,
        milkCollected: 7,
        milkChurned: 4,
        milkSold: 3,
      }),
    ];

    const stored = encodeStatHistory(history);
    expect(stored).toEqual({
      from: 0,
      base: [0, 0, 0, 0, 0, 0, 0, 0],
      steps: [
        [12, 10, 6, 4, 5, 4, 2, 1],
        [18, 15, 12, 8, 4, 3, 2, 2],
      ],
    });
    expect(stored.base).toHaveLength(STAT_HISTORY_TOTALS_LENGTH);
    expect(decodeStatHistory(stored)).toEqual(history);
  });

  it('expands legacy four-value egg history with zero milk counters', () => {
    const legacy = {
      from: 0,
      base: [0, 0, 0, 0],
      steps: [
        [12, 10, 6, 4],
        [18, 15, 12, 8],
      ],
    };
    expect(legacy.base).toHaveLength(LEGACY_STAT_HISTORY_TOTALS_LENGTH);
    expect(decodeStatHistory(legacy)).toEqual([
      snapshot(0),
      snapshot(60, {
        eggsLaid: 12,
        eggsCollected: 10,
        eggsCooked: 6,
        eggsSold: 4,
      }),
      snapshot(120, {
        eggsLaid: 30,
        eggsCollected: 25,
        eggsCooked: 18,
        eggsSold: 12,
      }),
    ]);
  });

  it('normalizes legacy and current totals tuples and rejects malformed ones', () => {
    expect(normalizeStatHistoryTotals([1, 2, 3, 4])).toEqual([
      1, 2, 3, 4, 0, 0, 0, 0,
    ]);
    expect(normalizeStatHistoryTotals([1, 2, 3, 4, 5, 6, 7, 8])).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ]);
    expect(normalizeStatHistoryTotals([1, 2])).toBeNull();
    expect(normalizeStatHistoryTotals([0, 0, 0, 0, 0, 0, 0])).toBeNull();
    expect(normalizeStatHistoryTotals([0, 0, 0, -1])).toBeNull();
    expect(normalizeStatHistoryTotals([0, 0, 0, Number.NaN])).toBeNull();
  });

  it('projects selected counters into chart rows', () => {
    const history = [
      snapshot(0),
      snapshot(60, {
        eggsLaid: 12,
        eggsCollected: 10,
        eggsCooked: 6,
        eggsSold: 4,
        milkProduced: 5,
        milkCollected: 4,
        milkChurned: 2,
        milkSold: 1,
      }),
    ];
    expect(projectStatHistory(history, [...MILK_HISTORY_COUNTERS])).toEqual([
      { at: 0, milkProduced: 0, milkCollected: 0, milkChurned: 0, milkSold: 0 },
      {
        at: 60,
        milkProduced: 5,
        milkCollected: 4,
        milkChurned: 2,
        milkSold: 1,
      },
    ]);
    expect(projectStatHistory(history)[0]).toEqual({
      at: 0,
      ...Object.fromEntries(STAT_HISTORY_COUNTERS.map((key) => [key, 0])),
    });
  });

  it('encodes an empty history as an empty baseline', () => {
    expect(encodeStatHistory([])).toEqual({
      from: 0,
      base: [0, 0, 0, 0, 0, 0, 0, 0],
      steps: [],
    });
  });
});
