import { type Mesh, Transform } from 'ogl';
import { addMesh } from './mesh';
import type { FarmWorld } from './world';

export interface ProgressBar {
  group: Transform;
  fill: Mesh;
  width: number;
  fillProgram: Mesh['program'];
  fullProgram: Mesh['program'];
}

export interface ProgressBarOptions {
  parent: Transform;
  position: [number, number, number];
  width: number;
  fillProgram: Mesh['program'];
}

export type ProgressBarState = 'idle' | 'progress' | 'full';

// Tilt the bar so it faces the fixed follow camera from above.
const BAR_TILT = 0.86;
const FULL_FLASH_SPEED = 7;

export function createProgressBar(
  world: FarmWorld,
  { parent, position, width, fillProgram }: ProgressBarOptions,
): ProgressBar {
  const { gl, geometries, materials } = world;
  const group = new Transform();
  group.position.set(...position);
  group.rotation.x = BAR_TILT;
  group.setParent(parent);

  addMesh(gl, {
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
    fill,
    width,
    fillProgram,
    fullProgram: materials.barFull,
  };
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
  const width = Math.max(bar.width * clamped, 0.02);
  bar.fill.scale.x = width;
  bar.fill.position.x = -(bar.width - width) / 2;

  if (state === 'full') {
    const elapsed = options.elapsed ?? 0;
    const flash = Math.sin(elapsed * FULL_FLASH_SPEED) > 0;
    bar.fill.program = flash ? bar.fullProgram : bar.fillProgram;
  } else {
    bar.fill.program = bar.fillProgram;
  }
}
