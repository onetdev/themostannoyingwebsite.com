import * as THREE from 'three';
import { FARM_LAYOUT, SKYSCRAPER_MAX_LEVEL } from '../game';
import { addMesh } from './mesh';
import { createProgressBar, type ProgressBar } from './progress';
import type { FarmWorld } from './world';

/**
 * Data-center venue. Replaces the old skyscraper: the same fenced lot now
 * grows one 5×5 server block per purchased level, stacked in a column. The
 * shell is matte near-black, with a dark glass band holding rows of blinking
 * rack LEDs and a roof vent. The pad label in `stations.ts` /
 * `GameInfoOverlays.tsx` calls it the data center.
 */

const BLOCK_HEIGHT = 2.1;
const BLOCK_SIZE = 5;
const LED_COLUMNS = 7;
const LED_ROWS = 2;
const LED_SIZE = 0.12;

export interface DataBlock {
  root: THREE.Group;
  leds: THREE.Mesh[];
  /** Deterministic per-LED phase offset for blink patterns. */
  ledPhases: number[];
}

export interface DataCenterView {
  root: THREE.Group;
  blocks: DataBlock[];
  roof: THREE.Group;
  beacon: THREE.Mesh;
  progress: ProgressBar;
}

interface LedStripOptions {
  world: FarmWorld;
  parent: THREE.Group;
  orientation: 'x' | 'z';
  side: 1 | -1;
  blockIndex: number;
  leds: THREE.Mesh[];
  ledPhases: number[];
}

function addLedStrip({
  world,
  parent,
  orientation,
  side,
  blockIndex,
  leds,
  ledPhases,
}: LedStripOptions): void {
  const { gl, geometries, materials } = world;
  for (let row = 0; row < LED_ROWS; row += 1) {
    for (let column = 0; column < LED_COLUMNS; column += 1) {
      const offset = (column - (LED_COLUMNS - 1) / 2) * 0.62;
      const y = BLOCK_HEIGHT * 0.36 + row * 0.5;
      const lit = (column + row + blockIndex) % 3 !== 0;
      const position: [number, number, number] =
        orientation === 'z'
          ? [offset, y, side * (BLOCK_SIZE / 2 + 0.012)]
          : [side * (BLOCK_SIZE / 2 + 0.012), y, offset];
      const scale: [number, number, number] =
        orientation === 'z'
          ? [LED_SIZE, LED_SIZE, 0.04]
          : [0.04, LED_SIZE, LED_SIZE];
      const led = addMesh(gl, {
        parent,
        geometry: geometries.box,
        program: lit ? materials.skyscraperGlassLit : materials.skyscraperGlass,
        position,
        scale,
      });
      led.userData.eggTowerDynamic = true;
      led.userData.eggTowerKeep = true;
      leds.push(led);
      ledPhases.push(
        column * 0.7 +
          row * 1.3 +
          blockIndex * 2.1 +
          (orientation === 'x' ? 0.9 : 0),
      );
    }
  }
}

function createBlock(world: FarmWorld, level: number): DataBlock {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  root.position.set(0, level * BLOCK_HEIGHT, 0);
  const body = addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.skyscraperConcrete,
    position: [0, BLOCK_HEIGHT / 2, 0],
    scale: [BLOCK_SIZE, BLOCK_HEIGHT - 0.06, BLOCK_SIZE],
  });
  body.userData.eggTowerDynamic = true;
  body.userData.eggTowerKeep = true;
  // Dark server glass band around the block behind the LED rows.
  for (const side of [-1, 1] as const) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.skyscraperDark,
      position: [0, BLOCK_HEIGHT * 0.48, side * (BLOCK_SIZE / 2 + 0.005)],
      scale: [BLOCK_SIZE - 0.36, BLOCK_HEIGHT * 0.44, 0.02],
    });
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.skyscraperDark,
      position: [side * (BLOCK_SIZE / 2 + 0.005), BLOCK_HEIGHT * 0.48, 0],
      scale: [0.02, BLOCK_HEIGHT * 0.44, BLOCK_SIZE - 0.36],
    });
  }
  // Roof edge trim and a small rooftop vent/antenna.
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.skyscraperFrame,
    position: [0, BLOCK_HEIGHT - 0.04, 0],
    scale: [BLOCK_SIZE + 0.14, 0.08, BLOCK_SIZE + 0.14],
  });
  const leds: THREE.Mesh[] = [];
  const ledPhases: number[] = [];
  for (const side of [-1, 1] as const) {
    addLedStrip({
      world,
      parent: root,
      orientation: 'z',
      side,
      blockIndex: level,
      leds,
      ledPhases,
    });
    addLedStrip({
      world,
      parent: root,
      orientation: 'x',
      side,
      blockIndex: level,
      leds,
      ledPhases,
    });
  }
  return { root, leds, ledPhases };
}

export function createDataCenter(world: FarmWorld): DataCenterView {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  root.position.set(FARM_LAYOUT.skyscraper.x, 0, FARM_LAYOUT.skyscraper.z);
  world.scene.add(root);

  // Fenced equipment pad around the lot.
  for (const side of [-1, 1] as const) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.fenceDark,
      position: [0, 0.03, side * 2.46],
      scale: [4.94, 0.06, 0.08],
    });
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.fenceDark,
      position: [side * 2.46, 0.03, 0],
      scale: [0.08, 0.06, 4.94],
    });
  }

  const blocks: DataBlock[] = [];
  for (let level = 0; level < SKYSCRAPER_MAX_LEVEL; level += 1) {
    const block = createBlock(world, level);
    block.root.visible = false;
    root.add(block.root);
    blocks.push(block);
  }

  const roof = new THREE.Group();
  roof.position.set(0, SKYSCRAPER_MAX_LEVEL * BLOCK_HEIGHT, 0);
  root.add(roof);
  roof.visible = false;
  addMesh(gl, {
    parent: roof,
    geometry: geometries.box,
    program: materials.skyscraperRoof,
    position: [0, 0.25, 0],
    scale: [BLOCK_SIZE, 0.5, BLOCK_SIZE],
  });
  addMesh(gl, {
    parent: roof,
    geometry: geometries.box,
    program: materials.skyscraperConcrete,
    position: [0, 0.75, 0],
    scale: [2.0, 0.5, 2.0],
  });
  addMesh(gl, {
    parent: roof,
    geometry: geometries.cylinder,
    program: materials.skyscraperAntenna,
    position: [0, 2.2, 0],
    scale: [0.09, 2.5, 0.09],
  });
  // Beacon on top of the antenna (blinks at night).
  const beacon = addMesh(gl, {
    parent: roof,
    geometry: geometries.sphere,
    program: materials.skyscraperAntenna,
    position: [0, 3.5, 0],
    scale: [0.16, 0.16, 0.16],
  });
  beacon.userData.eggTowerDynamic = true;
  beacon.userData.eggTowerKeep = true;

  const progress = createProgressBar(world, {
    parent: root,
    position: [0, 0.18, BLOCK_SIZE / 2 - 0.4],
    width: 3.2,
    fillProgram: materials.star,
  });
  progress.group.rotation.x = -Math.PI / 2;

  return { root, blocks, roof, beacon, progress };
}

/**
 * Shows the built blocks and pulses rack LEDs so the venue reads as an active
 * data center. `nightness` (0..1) brightens the blink at night.
 */
export function syncDataCenter(
  view: DataCenterView,
  level: number,
  elapsed: number,
  nightness = 0,
): void {
  const clamped = Math.max(0, Math.min(SKYSCRAPER_MAX_LEVEL, level));
  view.blocks.forEach((block, index) => {
    block.root.visible = index < clamped;
    if (!block.root.visible) {
      return;
    }
    // Rack LEDs blink in two independent wave layers so the facade reads as
    // busy server traffic; the blinking stays lively day and night, with a
    // slight night boost.
    const speed = 6.5 + nightness * 2.5;
    block.leds.forEach((led, ledIndex) => {
      const phase = block.ledPhases[ledIndex] ?? 0;
      const fast = Math.sin(elapsed * speed + phase);
      const slow = Math.sin(elapsed * 2.1 + phase * 0.37) > -0.2;
      led.visible = fast > -0.25 && slow;
    });
  });
  view.roof.visible = clamped >= SKYSCRAPER_MAX_LEVEL;
  if (view.roof.visible) {
    // Red aviation beacon blinks twice a second at night.
    const pulse = 0.55 + 0.45 * nightness;
    view.beacon.visible = Math.sin(elapsed * 3.2) * pulse > -0.2;
  } else {
    view.beacon.visible = false;
  }
}

export { BLOCK_SIZE as DATA_CENTER_BLOCK_SIZE };
export const DATA_CENTER_BLOCK_HEIGHT = BLOCK_HEIGHT;
