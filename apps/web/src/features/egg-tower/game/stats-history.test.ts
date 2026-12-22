import {
  createStatHistory,
  decodeStatHistory,
  encodeStatHistory,
  recordStatHistory,
  STAT_HISTORY_MAX_STEPS,
  STAT_HISTORY_SAMPLE_SECONDS,
  STAT_HISTORY_WINDOW_SECONDS,
} from './stats-history';
import type { GameStats } from './types';

function stats(
  eggsLaid: number,
  eggsCollected = 0,
  eggsCooked = 0,
  eggsSold = 0,
): GameStats {
  return {
    eggsLaid,
    eggsCollected,
    eggsCooked,
    eggsSold,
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
  };
}

describe('egg tower stat history', () => {
  it('starts with a zero-time baseline snapshot', () => {
    expect(createStatHistory(stats(0, 0, 0, 0))).toEqual([
      {
        at: 0,
        eggsLaid: 0,
        eggsCollected: 0,
        eggsCooked: 0,
        eggsSold: 0,
      },
    ]);
  });

  it('records only once per minute boundary of simulation time', () => {
    let history = createStatHistory(stats(0));
    history = recordStatHistory(history, 59.9, stats(5));
    expect(history).toHaveLength(1);

    history = recordStatHistory(history, 60, stats(10, 7, 3, 2));
    history = recordStatHistory(history, 119.9, stats(99));
    expect(history).toEqual([
      {
        at: 0,
        eggsLaid: 0,
        eggsCollected: 0,
        eggsCooked: 0,
        eggsSold: 0,
      },
      {
        at: 60,
        eggsLaid: 10,
        eggsCollected: 7,
        eggsCooked: 3,
        eggsSold: 2,
      },
    ]);
  });

  it('records one reading at the crossed boundary when frames skip minutes', () => {
    let history = createStatHistory(stats(0));
    history = recordStatHistory(history, 185.4, stats(40, 30, 20, 10));
    expect(history.at(-1)).toEqual({
      at: 180,
      eggsLaid: 40,
      eggsCollected: 30,
      eggsCooked: 20,
      eggsSold: 10,
    });
  });

  it('rolls off older points so the window covers a full hour', () => {
    let history = createStatHistory(stats(0));
    for (let minute = 1; minute <= 65; minute += 1) {
      history = recordStatHistory(
        history,
        minute * STAT_HISTORY_SAMPLE_SECONDS,
        stats(minute),
      );
    }
    expect(history).toHaveLength(STAT_HISTORY_MAX_STEPS + 1);
    expect(history[0]?.at).toBe(5 * STAT_HISTORY_SAMPLE_SECONDS);
    expect(history.at(-1)?.at).toBe(
      STAT_HISTORY_WINDOW_SECONDS + 5 * STAT_HISTORY_SAMPLE_SECONDS,
    );
  });

  it('packs samples into a baseline plus increments and round-trips them', () => {
    const history = [
      { at: 0, eggsLaid: 0, eggsCollected: 0, eggsCooked: 0, eggsSold: 0 },
      {
        at: 60,
        eggsLaid: 12,
        eggsCollected: 10,
        eggsCooked: 6,
        eggsSold: 4,
      },
      {
        at: 120,
        eggsLaid: 30,
        eggsCollected: 25,
        eggsCooked: 18,
        eggsSold: 12,
      },
    ];

    const stored = encodeStatHistory(history);
    expect(stored).toEqual({
      from: 0,
      base: [0, 0, 0, 0],
      steps: [
        [12, 10, 6, 4],
        [18, 15, 12, 8],
      ],
    });
    expect(decodeStatHistory(stored)).toEqual(history);
  });

  it('encodes an empty history as an empty baseline', () => {
    expect(encodeStatHistory([])).toEqual({
      from: 0,
      base: [0, 0, 0, 0],
      steps: [],
    });
  });
});
