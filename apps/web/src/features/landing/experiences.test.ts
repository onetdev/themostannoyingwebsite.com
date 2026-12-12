import { EXPERIENCE_CATEGORIES, LANDING_EXPERIENCES } from './experiences';

describe('LANDING_EXPERIENCES', () => {
  it('lists the full experience district once', () => {
    const ids = LANDING_EXPERIENCES.map((experience) => experience.id);

    expect(ids).toHaveLength(7);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('uses known categories', () => {
    for (const experience of LANDING_EXPERIENCES) {
      expect(EXPERIENCE_CATEGORIES).toContain(experience.category);
    }
  });

  it('links each experience to a unique destination', () => {
    const destinations = LANDING_EXPERIENCES.map((experience) =>
      JSON.stringify(experience.hrefFor),
    );

    expect(new Set(destinations).size).toBe(destinations.length);
  });
});
