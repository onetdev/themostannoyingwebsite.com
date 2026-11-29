import { mulberry32, stringToSeed } from './random';

/**
 * Generated artwork stays inside this lightness band so white initials keep at
 * least ~4.6:1 contrast even at the most saturated chroma (worst case is cyan,
 * not yellow). The component adds a text shadow on top for extra legibility.
 */
const MIN_LIGHTNESS = 0.38;
const MAX_LIGHTNESS = 0.46;

/**
 * Deliberately high chroma: most entries sit at or beyond the sRGB gamut edge,
 * so browsers render the most vivid version of each hue.
 */
const MIN_CHROMA = 0.26;
const MAX_CHROMA = 0.34;

export interface AvatarArtwork {
  /** CSS `background-image` value deterministically derived from the seed. */
  backgroundImage: string;
  /** The two gradient rotations in degrees. */
  angles: [number, number];
  /** The three generated hues in degrees. */
  hues: [number, number, number];
}

function formatOklch(lightness: number, chroma: number, hue: number): string {
  return `oklch(${lightness.toFixed(3)} ${chroma.toFixed(3)} ${hue.toFixed(1)})`;
}

function randomInt(rand: () => number, min: number, max: number): number {
  return min + Math.floor(rand() * (max - min + 1));
}

/**
 * Builds a deterministic, colorful avatar background from a stable seed.
 *
 * Three hues are spaced around the color wheel, each with its own lightness and
 * chroma, then layered as two gradients at different angles. The same seed
 * always produces the same artwork; different seeds pick different hues,
 * angles and blends.
 */
export function createAvatarArtwork(seed: string): AvatarArtwork {
  const rand = mulberry32(stringToSeed(seed));

  const hueA = randomInt(rand, 0, 359);
  const hueB = (hueA + randomInt(rand, 45, 135)) % 360;
  const hueC = (hueB + randomInt(rand, 45, 135)) % 360;

  const angleA = randomInt(rand, 0, 359);
  const angleB = (angleA + randomInt(rand, 40, 160)) % 360;

  const [colorA, colorB, colorC] = [hueA, hueB, hueC].map((hue) =>
    formatOklch(
      MIN_LIGHTNESS + rand() * (MAX_LIGHTNESS - MIN_LIGHTNESS),
      MIN_CHROMA + rand() * (MAX_CHROMA - MIN_CHROMA),
      hue,
    ),
  );

  const base = `linear-gradient(${angleA}deg, ${colorA} 0%, ${colorB} 100%)`;
  const accent = `linear-gradient(${angleB}deg, transparent ${randomInt(rand, 10, 39)}%, ${colorC} 100%)`;

  return {
    angles: [angleA, angleB],
    hues: [hueA, hueB, hueC],
    backgroundImage: `${accent}, ${base}`,
  };
}

/**
 * Derives up to two initials from a display name. Multi-word names use the
 * first letter of each of the first two words, so "Countess Beatrix von
 * Harten" becomes "CB" rather than "CO".
 */
export function getAvatarInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials = parts
    .slice(0, 2)
    .map((part) => Array.from(part)[0]?.toUpperCase() ?? '')
    .join('');

  return initials || '?';
}
