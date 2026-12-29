jest.mock('use-intl', () => ({ useTranslations: () => (key: string) => key }));

import en from '#/i18n/en';
import { eventToFeedEntry } from './HudEventFeed';

describe('eventToFeedEntry', () => {
  it('maps notable events to feed entries and ignores the rest', () => {
    expect(eventToFeedEntry({ type: 'truck-arrived', x: 0, z: 0 })).toEqual({
      key: 'hud.feed.truckArrived',
    });
    expect(
      eventToFeedEntry({
        type: 'truck-sold',
        count: 4,
        gross: 4,
        wallet: 4,
        garnish: 0,
        x: 0,
        z: 0,
      }),
    ).toEqual({ key: 'hud.feed.truckSold', values: { count: 4 } });
    expect(eventToFeedEntry({ type: 'day-rolled', day: 3 })).toEqual({
      key: 'hud.feed.dayRolled',
      values: { day: 3 },
    });
    expect(
      eventToFeedEntry({ type: 'ufo-abducted', x: 0, z: 0, cowsLeft: 1 }),
    ).toEqual({ key: 'hud.feed.ufoAbducted' });
    expect(
      eventToFeedEntry({
        type: 'weasel-ate',
        coopIndex: 0,
        x: 0,
        z: 0,
        hensLeft: 1,
      }),
    ).toEqual({ key: 'hud.feed.weaselAte' });
    expect(
      eventToFeedEntry({
        type: 'purchase-complete',
        stationId: 'tool-scythe',
        kind: 'scythe',
      }),
    ).toEqual({ key: 'hud.feed.purchase', values: { station: 'tool-scythe' } });
    expect(
      eventToFeedEntry({
        type: 'egg-transfer',
        from: { x: 0, z: 0 },
        to: { x: 1, z: 1 },
        toTarget: 'trash',
        count: 1,
        cooked: false,
      }),
    ).toBeNull();
  });
});

describe('event feed translation keys', () => {
  function get(path: string): unknown {
    return path
      .split('.')
      .reduce<unknown>(
        (acc, key) =>
          acc && typeof acc === 'object'
            ? (acc as Record<string, unknown>)[key]
            : undefined,
        en,
      );
  }

  it('resolves every produced feed key in the eggTower bundle', () => {
    const samples = [
      { type: 'purchase-complete', stationId: 'x', kind: 'scythe' },
      { type: 'truck-arrived', x: 0, z: 0 },
      {
        type: 'truck-sold',
        count: 1,
        gross: 1,
        wallet: 1,
        garnish: 0,
        x: 0,
        z: 0,
      },
      { type: 'truck-departed', x: 0, z: 0 },
      { type: 'weasel-ate', coopIndex: 0, x: 0, z: 0, hensLeft: 1 },
      { type: 'ufo-abducted', x: 0, z: 0, cowsLeft: 1 },
      {
        type: 'loan-milestone',
        offerId: 'small',
        milestoneId: 'coopYard',
        remaining: 1,
      },
      { type: 'customer-exploded', id: 1, x: 0, z: 0 },
      { type: 'day-rolled', day: 2 },
    ] as const;
    for (const sample of samples) {
      const entry = eventToFeedEntry(sample as never);
      expect(entry).not.toBeNull();
      if (entry) {
        expect(typeof get(entry.key)).toBe('string');
      }
    }
  });
});
