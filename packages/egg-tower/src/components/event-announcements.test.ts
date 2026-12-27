import { getAnnouncementForEvents } from './event-announcements';

describe('getAnnouncementForEvents', () => {
  const t = ((key: string) => key) as never;

  it('returns null when no event needs announcing', () => {
    expect(
      getAnnouncementForEvents([{ type: 'truck-departed', x: 0, z: 0 }], t),
    ).toBeNull();
  });

  it('returns the last announcement-worthy event text in the tick', () => {
    const message = getAnnouncementForEvents(
      [
        { type: 'truck-arrived', x: 0, z: 0 },
        {
          type: 'truck-sold',
          count: 4,
          gross: 4,
          wallet: 4,
          garnish: 0,
          x: 0,
          z: 0,
        },
      ],
      t,
    );
    expect(message).toContain('announcements.truckSold');
  });
});
