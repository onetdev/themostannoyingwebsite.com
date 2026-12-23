import {
  DAY_NIGHT_CYCLE_SECONDS,
  getCyclePhase,
  type TimeOverride,
} from '../../game';

export interface DayNightLighting {
  /** Sky / clear color in normalised RGB. */
  sky: [number, number, number, number];
  /** Shared lighting values. */
  ambient: number;
  sunColor: [number, number, number];
  lightDirection: [number, number, number];
  /** Fog color (RGB) for the farm horizon. */
  fog: [number, number, number];
}

export { DAY_NIGHT_CYCLE_SECONDS };

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mixColor(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}

const SKY_DAY: [number, number, number] = [0.66, 0.82, 0.9];
const SKY_DUSK: [number, number, number] = [0.9, 0.56, 0.36];
// Deep night is blue-tinted rather than plain dark, dimming far below dusk so
// unlit farm areas read as genuinely dark and lamp pools matter.
const SKY_NIGHT: [number, number, number] = [0.02, 0.035, 0.1];

const SUN_DAY: [number, number, number] = [1.0, 0.98, 0.92];
const SUN_DUSK: [number, number, number] = [1.0, 0.66, 0.4];
const SUN_NIGHT: [number, number, number] = [0.18, 0.24, 0.46];

// Midday ambient matches the v2 daytime fill exactly; midnight drops much
// darker so the night lighting curve stays unchanged at day and dims at night.
const DAY_AMBIENT = 0.58;
const NIGHT_AMBIENT = 0.08;

/**
 * True visual night strength 0..1 (0 at day, 1 at midnight), used for lamp
 * posts, data-center LEDs and the night tint on the sky/ambient light.
 */
export function getNightness(
  lighting: Pick<DayNightLighting, 'ambient'>,
): number {
  // Ambient is NIGHT_AMBIENT at midnight and DAY_AMBIENT at midday.
  const t = (DAY_AMBIENT - lighting.ambient) / (DAY_AMBIENT - NIGHT_AMBIENT);
  return Math.min(1, Math.max(0, t));
}

/**
 * Sun direction for a given daylight amount (0 = midnight, 1 = midday). The sun
 * swings overhead from east to west through the day and the direction is kept
 * well above the horizon so the shadow frustum never degenerates.
 */
export function getLightDirection(dayAmount: number): [number, number, number] {
  const sunAngle = (dayAmount - 0.5) * Math.PI;
  return [
    Math.sin(sunAngle) * 0.9 + 0.2,
    Math.max(0.35, Math.cos(sunAngle)),
    Math.cos(sunAngle * 0.5) * 0.55,
  ];
}

/**
 * Pure visual day/night curve derived from elapsed time. 60s of each 120s
 * cycle is daylight; the half-way point is sunset and 90s is midnight.
 */
export function getDayNightLighting(
  elapsed: number,
  override?: TimeOverride,
): DayNightLighting {
  const phase = getCyclePhase(elapsed, override);
  // Daylight centred at phase 0.25, night centred at 0.75.
  const dayAmount = Math.cos(phase * Math.PI * 2 - Math.PI * 0.5) * 0.5 + 0.5;
  const daylight = smoothstep(0.18, 0.62, dayAmount);
  const dusk = Math.max(0, 1 - Math.abs(dayAmount - 0.45) * 3.2);

  const skyBase = mixColor(SKY_NIGHT, SKY_DAY, daylight);
  const sky = mixColor(skyBase, SKY_DUSK, dusk * 0.55);
  const sunColor = mixColor(
    mixColor(SUN_NIGHT, SUN_DAY, daylight),
    SUN_DUSK,
    dusk * 0.6,
  );
  const ambient = mix(NIGHT_AMBIENT, DAY_AMBIENT, daylight);

  // Sun swings overhead from east to west through the day, below the horizon
  // at night so the moonlight comes from the opposite side.
  const lightDirection = getLightDirection(dayAmount);

  return {
    sky: [sky[0], sky[1], sky[2], 1],
    ambient,
    sunColor,
    lightDirection,
    fog: [sky[0] * 0.94, sky[1] * 0.96, sky[2] * 0.98],
  };
}
