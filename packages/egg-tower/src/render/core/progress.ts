import * as THREE from 'three';
import { registerYawFollower } from '#/render/camera/camera-state';
import { createToonGradientMap } from './materials';
import { addMesh } from './mesh';
import type { FarmWorld } from './world';

export interface ProgressBar {
  group: THREE.Group;
  back: THREE.Mesh;
  fill: THREE.Mesh;
  width: number;
  /** Last displayed 0..1 ratio, kept so a width change can re-lay the fill. */
  progress: number;
  fillProgram: THREE.Material;
  fullProgram: THREE.Material;
  /** Optional traffic-light material set used by `updateWorldBar`. */
  palette?: WorldBarPalette;
}

export interface ProgressBarOptions {
  parent: THREE.Group;
  position: [number, number, number];
  width: number;
  fillProgram: THREE.Material;
  palette?: WorldBarPalette;
}

export type ProgressBarState = 'idle' | 'progress' | 'full';

export type WorldBarMode = 'fill' | 'drain';
export type WorldBarTone = 'green' | 'amber' | 'red';

export interface WorldBarPalette {
  green: THREE.Material;
  amber: THREE.Material;
  red: THREE.Material;
}

export interface WorldBarThresholds {
  /** At or below this ratio the bar turns amber (default 0.5). */
  amber?: number;
  /** At or below this ratio the bar turns red (default 0.25). */
  red?: number;
}

export interface WorldBarOptions {
  elapsed?: number;
  state?: ProgressBarState;
  thresholds?: WorldBarThresholds;
}

export const WORLD_BAR_COLOR_HEX: Record<WorldBarTone, string> = {
  green: '#55c26a',
  amber: '#f0b63a',
  red: '#e0453a',
};

export const WORLD_BAR_THRESHOLDS: Required<WorldBarThresholds> = {
  amber: 0.5,
  red: 0.25,
};

// Tilt the bar so it faces the fixed follow camera from above.
const BAR_TILT = 0.86;
/** Angular speed of the full-state flash, shared with canvas-drawn bars. */
export const FULL_FLASH_SPEED = 7;

let sharedPalette: WorldBarPalette | null = null;

function getWorldBarPalette(): WorldBarPalette {
  if (!sharedPalette) {
    const gradientMap = createToonGradientMap();
    const toon = (tone: WorldBarTone): THREE.Material =>
      new THREE.MeshToonMaterial({
        color: WORLD_BAR_COLOR_HEX[tone],
        gradientMap,
        name: `bar-${tone}`,
      });
    sharedPalette = {
      green: toon('green'),
      amber: toon('amber'),
      red: toon('red'),
    };
  }
  return sharedPalette;
}

/** Resolves the traffic-light tone for a displayed 0..1 ratio. */
export function getWorldBarTone(
  ratio: number,
  thresholds: WorldBarThresholds = WORLD_BAR_THRESHOLDS,
): WorldBarTone {
  const amber = thresholds.amber ?? WORLD_BAR_THRESHOLDS.amber;
  const red = thresholds.red ?? WORLD_BAR_THRESHOLDS.red;
  if (ratio <= red) {
    return 'red';
  }
  if (ratio <= amber) {
    return 'amber';
  }
  return 'green';
}

export function createProgressBar(
  world: FarmWorld,
  { parent, position, width, fillProgram, palette }: ProgressBarOptions,
): ProgressBar {
  const { gl, geometries, materials } = world;
  const group = new THREE.Group();
  group.position.set(...position);
  parent.add(group);
  // Bars tilt toward the camera and follow its yaw like billboards.
  registerYawFollower(group, BAR_TILT);
  group.visible = false;

  const back = addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barBack,
    position: [0, 0, 0],
    scale: [width + 0.1, 0.04, 0.1],
  });
  const fill = addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: fillProgram,
    position: [0, 0.025, 0],
    scale: [width, 0.04, 0.12],
  });
  group.visible = false;
  return {
    group,
    back,
    fill,
    width,
    progress: 0,
    fillProgram,
    fullProgram: materials.barFull,
    palette,
  };
}

/** Resizes a progress bar to the width of its station footprint. */
export function setProgressBarWidth(bar: ProgressBar, width: number): void {
  if (bar.width === width) {
    return;
  }
  bar.width = width;
  bar.back.scale.x = width + 0.1;
  const clamped = Math.min(Math.max(bar.progress, 0), 1);
  const fillWidth = Math.max(width * clamped, 0.02);
  bar.fill.scale.x = fillWidth;
  bar.fill.position.x = -(width - fillWidth) / 2;
}

/**
 * Creates a progress bar with the traffic-light palette pre-attached so
 * `updateWorldBar` can shift it green → amber → red.
 */
export function createWorldBar(
  world: FarmWorld,
  options: ProgressBarOptions & { palette?: WorldBarPalette | null },
): ProgressBar {
  const palette =
    options.palette === null
      ? undefined
      : (options.palette ?? getWorldBarPalette());
  return createProgressBar(world, { ...options, palette });
}

export function updateProgressBar(
  bar: ProgressBar,
  progress: number,
  options: { elapsed?: number; state?: ProgressBarState } = {},
) {
  const state = options.state ?? (progress >= 0.999 ? 'full' : 'progress');
  const visible = state !== 'idle';
  bar.group.visible = visible;
  if (!visible) {
    return;
  }

  const clamped = Math.min(Math.max(progress, 0), 1);
  bar.progress = clamped;
  const width = Math.max(bar.width * clamped, 0.02);
  bar.fill.scale.x = width;
  bar.fill.position.x = -(bar.width - width) / 2;

  if (state === 'full') {
    const elapsed = options.elapsed ?? 0;
    const flash = Math.sin(elapsed * FULL_FLASH_SPEED) > 0;
    bar.fill.material = flash ? bar.fullProgram : bar.fillProgram;
  } else {
    bar.fill.material = bar.fillProgram;
  }
}

/**
 * Updates a world progress bar from an elapsed 0..1 ratio.
 * - `'fill'`: ratio 0→1 fills the bar left to right.
 * - `'drain'`: ratio 0→1 drains the bar from full to empty (1→0 displayed).
 *
 * Bars created with `createWorldBar` (or given a palette) shift
 * green → amber → red as the displayed ratio drops; full bars flash red.
 */
export function updateWorldBar(
  bar: ProgressBar,
  ratio: number,
  mode: WorldBarMode,
  options: WorldBarOptions = {},
): void {
  const clamped = Math.min(Math.max(ratio, 0), 1);
  // Fill bars grow with progress; drain bars shrink from full to empty as the
  // elapsed timer ratio approaches 1.
  const displayed = mode === 'fill' ? clamped : 1 - clamped;
  const isFillFull = mode === 'fill' && displayed >= 0.999;
  const state =
    options.state ??
    (isFillFull ? 'full' : displayed > 0 ? 'progress' : 'idle');

  updateProgressBar(bar, displayed, {
    elapsed: options.elapsed,
    state,
  });

  if (state === 'idle' || !bar.palette) {
    return;
  }

  const tone = getWorldBarTone(displayed, options.thresholds);
  let material: THREE.Material = bar.palette[tone];
  if (state === 'full') {
    const elapsed = options.elapsed ?? 0;
    const flash = Math.sin(elapsed * FULL_FLASH_SPEED) > 0;
    if (flash) {
      material = bar.fullProgram;
    }
  }
  bar.fill.material = material;
}
