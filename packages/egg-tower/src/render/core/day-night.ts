import { clockConfig } from '#/config';
import {
  getEffectiveTimeOfDay,
  type TimeOverride,
  wrapTimeOfDay,
} from '#/game';

const { phases: clockPhases } = clockConfig;

/**
 * Pure sky / sun / light palette derived from `timeOfDay` (0 midnight, 0.25
 * dawn, 0.5 noon, 0.75 dusk). Every consumer — sky dome shader, sun arc,
 * fog, shadows and lamps — reads this single curve.
 */

export interface DayNightLighting {
  /** Sky zenith colour (RGB, 0..1). */
  skyTop: [number, number, number];
  /** Sky horizon colour (RGB, 0..1). */
  skyHorizon: [number, number, number];
  /** Shared lighting values. */
  ambient: number;
  sunColor: [number, number, number];
  /** Unit-ish direction pointing from the ground towards the sun/moon. */
  lightDirection: [number, number, number];
  /** Sun intensity 0..1 (fades to 0 at night). */
  sunIntensity: number;
  /** Shadow darkness 0..1 (fades to 0 at night; castShadow stays on). */
  shadowIntensity: number;
  /** Procedural star visibility 0..1. */
  starStrength: number;
  /** Fog color (RGB) for the farm horizon. */
  fog: [number, number, number];
  /** Hemisphere/ambient fill colour (RGB) and strength. */
  fillColor: [number, number, number];
  fillIntensity: number;
}

export type ColorRGB = [number, number, number];
export type ColorRGB4 = [number, number, number, number];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mixColor(a: ColorRGB, b: ColorRGB, t: number): ColorRGB {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}

// Palette keyframes around the day.
const SKY_TOP_DAY: ColorRGB = [0.42, 0.68, 0.92];
// Linear RGB; kept very dark so sRGB output resolves to a deep navy night sky.
const SKY_TOP_NIGHT: ColorRGB = [0.003, 0.006, 0.02];

const SKY_HORIZON_DAY: ColorRGB = [0.72, 0.88, 0.98];
const SKY_HORIZON_DAWN: ColorRGB = [1.0, 0.66, 0.48];
const SKY_HORIZON_DUSK: ColorRGB = [0.95, 0.5, 0.36];
const SKY_HORIZON_NIGHT: ColorRGB = [0.008, 0.014, 0.038];

const SUN_HIGH: ColorRGB = [1.0, 0.98, 0.92];
const SUN_LOW: ColorRGB = [1.0, 0.62, 0.36];
const MOON: ColorRGB = [0.55, 0.68, 0.95];

const FILL_DAY: ColorRGB = [0.9, 0.95, 1.0];
const FILL_NIGHT: ColorRGB = [0.38, 0.5, 0.82];

/** Sun elevation tilt off the vertical zenith, in radians (~30°). */
export const SUN_ARC_TILT = (30 * Math.PI) / 180;

/**
 * Sun direction for a given `timeOfDay`. The sun rises in the east (+X) at
 * dawn, peaks at noon and sets in the west (−X) at dusk. The arc is tilted
 * `SUN_ARC_TILT` off zenith so noon shadows stay readable. At night the moon
 * takes over from the opposite side, kept above the horizon so shadow fit
 * never degenerates.
 */
export function getSunDirection(timeOfDay: number): ColorRGB {
  const t = wrapTimeOfDay(timeOfDay);
  // Day fraction: 0 at dawn, 0.5 at noon, 1 at dusk.
  const dayProgress =
    (t - clockPhases.dawn) / (clockPhases.dusk - clockPhases.dawn);
  const isDay = dayProgress >= 0 && dayProgress <= 1;
  if (isDay) {
    const arc = dayProgress * Math.PI; // 0 east -> PI west
    const elevation = Math.sin(arc);
    const horizontal = Math.cos(arc);
    // Tilt the arc off vertical: noon keeps a horizontal component so
    // buildings cast readable side shadows.
    const tilt = Math.sin(SUN_ARC_TILT);
    const up = Math.max(0, elevation) * Math.cos(SUN_ARC_TILT);
    return normalize([
      horizontal + tilt * Math.max(0, elevation),
      Math.max(0.18, up),
      tilt * 0.8 * Math.max(0, elevation) + 0.25,
    ]);
  }
  // Night: moon hangs high on the opposite side.
  const nightProgress =
    t < clockPhases.dawn ? t + 1 - clockPhases.dusk : t - clockPhases.dusk;
  const nightArc =
    (nightProgress / (1 - (clockPhases.dusk - clockPhases.dawn))) * Math.PI;
  const elevation = Math.sin(nightArc);
  return normalize([
    Math.cos(nightArc) * 0.6,
    Math.max(0.35, 0.5 + elevation * 0.45),
    0.55,
  ]);
}

function normalize(v: ColorRGB): ColorRGB {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
}

/**
 * Pure lighting curve from `timeOfDay`. Day = 0.25..0.75; night wraps around
 * midnight. Dawn/dusk get short warm transients; nights fade sun + shadows to
 * zero while keeping a readable cool-blue fill and starfield.
 */
export function getDayNightLighting(
  timeOfDay: number,
  override?: TimeOverride,
): DayNightLighting {
  const t = getEffectiveTimeOfDay({ timeOfDay }, override);
  const daylight = getDaylight(t);
  const twilight = getTwilight(t);
  const isDusk = t >= clockPhases.noon;

  const skyTop = mixColor(SKY_TOP_NIGHT, SKY_TOP_DAY, daylight);
  const horizonDayBase = mixColor(
    SKY_HORIZON_NIGHT,
    isDusk ? SKY_HORIZON_DUSK : SKY_HORIZON_DAWN,
    twilight,
  );
  const skyHorizon = mixColor(horizonDayBase, SKY_HORIZON_DAY, daylight);

  const sunBase = mixColor(MOON, SUN_HIGH, daylight);
  const sunColor = mixColor(sunBase, SUN_LOW, twilight * 0.8);
  const fog = mixColor(skyHorizon, skyTop, 0.35);

  const fillColor = mixColor(FILL_NIGHT, FILL_DAY, daylight);
  const ambient = mix(0.16, 0.58, daylight);
  const fillIntensity = mix(0.55, 1.0, daylight);

  return {
    skyTop,
    skyHorizon,
    ambient,
    sunColor,
    lightDirection: getSunDirection(t),
    sunIntensity: smoothstep(0.06, 0.3, daylight),
    shadowIntensity: smoothstep(0.08, 0.34, daylight),
    starStrength: 1 - smoothstep(0.04, 0.3, daylight),
    fog,
    fillColor,
    fillIntensity,
  };
}

/** 0 at night, 1 in full day. */
function getDaylight(t: number): number {
  if (t >= clockPhases.dawn && t <= clockPhases.dusk) {
    const arc =
      ((t - clockPhases.dawn) / (clockPhases.dusk - clockPhases.dawn)) *
      Math.PI;
    return smoothstep(0, 1, Math.sin(arc));
  }
  return 0;
}

/** Warm transient strength peaking at dawn/dusk. */
function getTwilight(t: number): number {
  const dawnBand = 1 - Math.abs(t - clockPhases.dawn) / 0.12;
  const duskBand = 1 - Math.abs(t - clockPhases.dusk) / 0.12;
  return Math.max(0, Math.min(1, Math.max(dawnBand, duskBand)));
}

/** True visual night strength 0..1 (0 at day, 1 at midnight), for lamps/LEDs. */
export function getNightness(
  lighting: Pick<DayNightLighting, 'ambient'>,
): number {
  const t = lighting.ambient;
  // Ambient is ~0.16 at midnight and 0.58 at midday.
  return Math.min(1, Math.max(0, (0.58 - t) / (0.58 - 0.16)));
}

/**
 * Vehicle lamp/light-rig strength: 0 through the bright day, 1 through the
 * night, with a short smooth band around dusk/dawn so lamps fade on/off
 * instead of popping. Unlike `getNightness` (ambient-driven, still > 0 for a
 * while after sunrise) this drops to 0 as soon as the day begins.
 */
export function getVehicleLightness(
  timeOfDay: number,
  override?: TimeOverride,
): number {
  const t = getEffectiveTimeOfDay({ timeOfDay }, override);
  const fade = 0.03;
  const { nightStart, nightEnd } = clockPhases;
  // Evening: fade in right after dusk, then stay fully on.
  if (t >= nightStart) {
    return smoothstep(nightStart, nightStart + fade, t);
  }
  // Morning: fade out just before dawn, then stay fully off through the day.
  if (t < nightEnd) {
    if (t <= nightEnd - fade) {
      return 1;
    }
    return 1 - smoothstep(nightEnd - fade, nightEnd, t);
  }
  return 0;
}

/** Converts a lighting colour to a THREE-friendly RGBA tuple. */
export function skyColor(lighting: DayNightLighting): ColorRGB4 {
  return [
    lighting.skyHorizon[0],
    lighting.skyHorizon[1],
    lighting.skyHorizon[2],
    1,
  ];
}
