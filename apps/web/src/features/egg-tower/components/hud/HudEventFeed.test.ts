jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

import { eventToFeedEntry } from './HudEventFeed';

describe('eventToFeedEntry', () => {
  it('maps notable events to feed entries and ignores the rest', () => {
    expect(eventToFeedEntry({ type: 'truck-arrived', x: 0, z: 0 })).toEqual({
      key: 'feed.truckArrived',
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
    ).toEqual({ key: 'feed.truckSold', values: { count: 4 } });
    expect(eventToFeedEntry({ type: 'day-rolled', day: 3 })).toEqual({
      key: 'feed.dayRolled',
      values: { day: 3 },
    });
    expect(
      eventToFeedEntry({
        type: 'purchase-complete',
        stationId: 'tool-scythe',
        kind: 'scythe',
      }),
    ).toEqual({ key: 'feed.purchase', values: { station: 'tool-scythe' } });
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
