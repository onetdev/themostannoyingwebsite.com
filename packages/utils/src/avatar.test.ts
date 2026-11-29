import { createAvatarArtwork, getAvatarInitials } from './avatar';

const circularDistance = (a: number, b: number) => {
  const diff = Math.abs(a - b) % 360;
  return Math.min(diff, 360 - diff);
};

describe('createAvatarArtwork', () => {
  it('is deterministic for the same seed', () => {
    expect(createAvatarArtwork('chaos-gremlin')).toEqual(
      createAvatarArtwork('chaos-gremlin'),
    );
  });

  it('changes when the seed changes', () => {
    expect(createAvatarArtwork('chaos-gremlin')).not.toEqual(
      createAvatarArtwork('bright-eyed-newcomer'),
    );
  });

  it('generates three well-spaced hues within the color wheel', () => {
    const { hues } = createAvatarArtwork('evidence-nerd');
    const [hueA, hueB, hueC] = hues;

    for (const hue of hues) {
      expect(hue).toBeGreaterThanOrEqual(0);
      expect(hue).toBeLessThan(360);
    }

    expect(circularDistance(hueA, hueB)).toBeGreaterThanOrEqual(45);
    expect(circularDistance(hueB, hueC)).toBeGreaterThanOrEqual(45);
    expect(circularDistance(hueA, hueC)).toBeGreaterThanOrEqual(45);
  });

  it('builds a layered, colorful gradient', () => {
    const { backgroundImage } = createAvatarArtwork('evidence-nerd');

    expect(backgroundImage.match(/oklch\(/g)).toHaveLength(3);
    expect(backgroundImage.match(/linear-gradient\(/g)).toHaveLength(2);
  });

  it('keeps both gradient angles within a full turn', () => {
    const { angles } = createAvatarArtwork('angle-seed');

    for (const angle of angles) {
      expect(angle).toBeGreaterThanOrEqual(0);
      expect(angle).toBeLessThan(360);
    }

    expect(angles[0]).not.toBe(angles[1]);
  });

  it('varies the artwork across seeds', () => {
    const variants = new Set(
      Array.from({ length: 20 }, (_, index) =>
        JSON.stringify(createAvatarArtwork(`seed-${index}`)),
      ),
    );

    expect(variants.size).toBeGreaterThan(1);
  });
});

describe('getAvatarInitials', () => {
  it('uses the first letter of the first two words', () => {
    expect(getAvatarInitials('Countess Beatrix von Harten')).toBe('CB');
    expect(getAvatarInitials('Bao Nguyen')).toBe('BN');
  });

  it('uses a single initial for a one-word name', () => {
    expect(getAvatarInitials('Prince')).toBe('P');
  });

  it('normalizes extra whitespace', () => {
    expect(getAvatarInitials('  Aisha   Rahmawati  ')).toBe('AR');
  });

  it('returns a placeholder for an empty name', () => {
    expect(getAvatarInitials('')).toBe('?');
    expect(getAvatarInitials('   ')).toBe('?');
  });
});
