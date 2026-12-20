import * as THREE from 'three';
import {
  COOP_UPGRADE_MAX_LEVEL,
  DAIRY_MAX_LEVEL,
  KITCHEN_MAX_LEVEL,
  SILO_MAX_LEVEL,
  SKYSCRAPER_MAX_LEVEL,
} from '../game';
import {
  createCoop,
  createKitchen,
  createQueueStand,
  createTrashBin,
  createWorker,
} from './buildings';
import { createBakery, createDairy, createSilo } from './buildings-farm';
import { createCornPlantMesh } from './corn-model';
import { createEmployeeViews } from './employees';
import { createFigure } from './figures';
import { addMesh } from './mesh';
import {
  createScrollWindow,
  getHeaderY,
  getLevelColumnX,
  getRowSlotY,
  SHOWCASE_CELL_SPACING,
  SHOWCASE_ROW_SPACING,
  SHOWCASE_VISIBLE_ROWS,
  scrollWindowBy,
} from './showcase-layout';
import { createSkyscraper, syncSkyscraper } from './skyscraper';
import { createCanvasSprite } from './textures';
import { createWeaselPool } from './weasels';
import { createFarmWorld, type FarmWorld } from './world';

export type ShowcaseRowId =
  | 'coop'
  | 'barn'
  | 'tower'
  | 'silo'
  | 'dairy'
  | 'bakery'
  | 'stand'
  | 'trash'
  | 'worker'
  | 'employee'
  | 'customer'
  | 'weasel'
  | 'corn';

export interface ShowcaseRow {
  id: ShowcaseRowId;
  /** How many variants the family has (1 for a single model). */
  levels: number;
}

/**
 * Model families shown on the showcase grid, top to bottom. Each row lists
 * only its applicable variants across the level columns.
 */
export const SHOWCASE_ROWS: readonly ShowcaseRow[] = [
  { id: 'coop', levels: COOP_UPGRADE_MAX_LEVEL },
  { id: 'barn', levels: KITCHEN_MAX_LEVEL },
  { id: 'tower', levels: SKYSCRAPER_MAX_LEVEL },
  { id: 'silo', levels: SILO_MAX_LEVEL },
  { id: 'dairy', levels: DAIRY_MAX_LEVEL },
  { id: 'bakery', levels: 1 },
  { id: 'stand', levels: 1 },
  { id: 'trash', levels: 1 },
  { id: 'worker', levels: 1 },
  { id: 'employee', levels: 5 },
  { id: 'customer', levels: 4 },
  { id: 'weasel', levels: 1 },
  { id: 'corn', levels: 1 },
];

export const SHOWCASE_MAX_LEVELS = Math.max(
  ...SHOWCASE_ROWS.map((row) => row.levels),
);
const _CELL_SPACING = SHOWCASE_CELL_SPACING;
const _ROW_SPACING = SHOWCASE_ROW_SPACING;
const CELL_RADIUS = 1.22;
const LABEL_COLUMN_GAP = 2.75;
const LABEL_HALF_WIDTH = 2.35;
const ROTATION_SPEED = 0.75;

/** Level column centers, left to right, centered around zero. */
export function getShowcaseLevelX(level: number): number {
  return getLevelColumnX(level, SHOWCASE_MAX_LEVELS);
}

const LABEL_COLUMN_X =
  getShowcaseLevelX(1) - LABEL_COLUMN_GAP - LABEL_HALF_WIDTH;

/** X center of the whole grid (label column + level columns). */
export function getShowcaseGridCenterX(): number {
  const left = LABEL_COLUMN_X - LABEL_HALF_WIDTH;
  const right = getShowcaseLevelX(SHOWCASE_MAX_LEVELS) + CELL_RADIUS;
  return (left + right) / 2;
}

/** Grid width including the label column. */
function getGridWidth(): number {
  const left = LABEL_COLUMN_X - LABEL_HALF_WIDTH;
  const right = getShowcaseLevelX(SHOWCASE_MAX_LEVELS) + CELL_RADIUS;
  return right - left;
}

export interface ShowcaseCell {
  /** Slot group positioned at the cell center; rotates in place. */
  root: THREE.Group;
  level: number;
}

export interface ShowcaseRowView {
  id: ShowcaseRowId;
  group: THREE.Group;
  cells: ShowcaseCell[];
  /** Easing target for the row group's Y position. */
  targetY: number;
}

interface RawCell {
  model: THREE.Group;
  level: number;
}

function buildCoopCells(world: FarmWorld): RawCell[] {
  return Array.from({ length: COOP_UPGRADE_MAX_LEVEL }, (_, index) => {
    const level = index + 1;
    const view = createCoop(world, { x: 0, z: 0, index });
    view.group.position.set(0, 0, 0);
    view.modelTiers.forEach((tier, tierIndex) => {
      tier.visible = tierIndex === 0 || level > tierIndex;
    });
    view.chickens.forEach((chicken, chickenIndex) => {
      chicken.visible = chickenIndex < Math.min(4, level + 1);
    });
    return { model: view.group, level };
  });
}

function buildBarnCells(world: FarmWorld): RawCell[] {
  return Array.from({ length: KITCHEN_MAX_LEVEL }, (_, index) => {
    const level = index + 1;
    const view = createKitchen(world);
    view.group.position.set(0, 0, 0);
    view.modelTiers.forEach((tier, tierIndex) => {
      tier.visible = tierIndex === 0 || level > tierIndex;
    });
    return { model: view.group, level };
  });
}

function buildTowerCells(world: FarmWorld): RawCell[] {
  return Array.from({ length: SKYSCRAPER_MAX_LEVEL }, (_, index) => {
    const level = index + 1;
    const view = createSkyscraper(world);
    view.root.position.set(0, 0, 0);
    syncSkyscraper(view, level);
    return { model: view.root, level };
  });
}

function cloneAcrossLevels(
  source: THREE.Group,
  levels: number,
): { model: THREE.Group; level: number }[] {
  source.position.set(0, 0, 0);
  source.visible = true;
  return Array.from({ length: levels }, (_, index) => ({
    model: index === 0 ? source : source.clone(true),
    level: index + 1,
  }));
}

function buildSiloCells(world: FarmWorld): RawCell[] {
  const view = createSilo(world);
  view.root.visible = true;
  view.cornStack.forEach((cob, index) => {
    cob.visible = index < 4;
  });
  return cloneAcrossLevels(view.root, SILO_MAX_LEVEL);
}

function buildDairyCells(world: FarmWorld): RawCell[] {
  const view = createDairy(world);
  view.root.visible = true;
  view.milkCans.forEach((can, index) => {
    can.visible = index < 2;
  });
  return cloneAcrossLevels(view.root, DAIRY_MAX_LEVEL);
}

function buildWorkerCell(world: FarmWorld): RawCell[] {
  const view = createWorker(world);
  view.group.position.set(0, 0, 0);
  view.group.visible = true;
  view.scythe.visible = true;
  view.cornStack.forEach((cob, index) => {
    cob.visible = index < 2;
  });
  return [{ model: view.group, level: 1 }];
}

function buildEmployeeCells(world: FarmWorld): RawCell[] {
  const views = createEmployeeViews(world);
  const order = [
    'autoCollector',
    'autoCook',
    'marketRunner',
    'autoTrash',
    'farmhand',
  ] as const;
  return order.map((id, index) => {
    const view = views.views[id];
    view.group.position.set(0, 0, 0);
    view.group.visible = true;
    return { model: view.group, level: index + 1 };
  });
}

function buildCustomerCells(world: FarmWorld): RawCell[] {
  const { materials } = world;
  const shirts = [
    materials.customerShirt0,
    materials.customerShirt1,
    materials.customerShirt2,
    materials.customerShirt3,
  ];
  return shirts.map((shirt, index) => {
    const rig = createFigure(world, {
      shirt,
      pants: materials.customerHair,
      skin: materials.customerSkin,
      hair: materials.customerHair,
      hat: null,
    });
    rig.root.position.set(0, 0, 0);
    rig.root.visible = true;
    return { model: rig.root, level: index + 1 };
  });
}

function buildWeaselCell(world: FarmWorld): RawCell[] {
  const pool = createWeaselPool(world);
  const view = pool.views[0];
  if (!view) {
    throw new Error('expected a weasel view');
  }
  view.group.position.set(0, 0, 0);
  view.group.visible = true;
  for (const extra of pool.views.slice(1)) {
    extra.group.removeFromParent();
  }
  return [{ model: view.group, level: 1 }];
}

function buildCornCell(world: FarmWorld): RawCell[] {
  const group = new THREE.Group();
  for (let index = 0; index < 3; index += 1) {
    const plant = createCornPlantMesh(world);
    plant.position.set((index - 1) * 0.5, 0, (index % 2) * 0.12 - 0.06);
    plant.rotation.y = index * 1.1 + 0.4;
    plant.scale.setScalar(index === 1 ? 1.05 : 0.9);
    group.add(plant);
  }
  return [{ model: group, level: 1 }];
}

function buildRawCells(world: FarmWorld, row: ShowcaseRow): RawCell[] {
  switch (row.id) {
    case 'coop':
      return buildCoopCells(world);
    case 'barn':
      return buildBarnCells(world);
    case 'tower':
      return buildTowerCells(world);
    case 'silo':
      return buildSiloCells(world);
    case 'dairy':
      return buildDairyCells(world);
    case 'bakery': {
      const view = createBakery(world);
      view.root.visible = true;
      view.ovenGlow.visible = true;
      return [{ model: view.root, level: 1 }];
    }
    case 'stand': {
      const view = createQueueStand(world);
      view.group.position.set(0, 0, 0);
      return [{ model: view.group, level: 1 }];
    }
    case 'trash': {
      const view = createTrashBin(world);
      view.group.position.set(0, 0, 0);
      return [{ model: view.group, level: 1 }];
    }
    case 'worker':
      return buildWorkerCell(world);
    case 'employee':
      return buildEmployeeCells(world);
    case 'customer':
      return buildCustomerCells(world);
    case 'weasel':
      return buildWeaselCell(world);
    case 'corn':
      return buildCornCell(world);
    default:
      return [{ model: new THREE.Group(), level: 1 }];
  }
}

/**
 * Centers a model on its slot origin (bottom center) and shrinks oversized
 * models so every variant fits the cell radius while spinning in place.
 */
function fitModelInSlot(model: THREE.Group): void {
  model.position.set(0, 0, 0);
  if (model.children.length === 0) {
    return;
  }
  const box = new THREE.Box3().setFromObject(model);
  if (box.isEmpty()) {
    return;
  }
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const radius = Math.max(size.x, size.z) * 0.5;
  const scale = radius > CELL_RADIUS ? CELL_RADIUS / radius : 1;
  model.scale.multiplyScalar(scale);
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
}

export function buildShowcaseRows(world: FarmWorld): ShowcaseRowView[] {
  return SHOWCASE_ROWS.map((row) => {
    const group = new THREE.Group();
    world.scene.add(group);
    const cells = buildRawCells(world, row).map(({ model, level }) => {
      const root = new THREE.Group();
      root.position.set(getShowcaseLevelX(level), 0, 0);
      fitModelInSlot(model);
      root.add(model);
      group.add(root);
      return { root, level };
    });
    return { id: row.id, group, cells, targetY: 0 };
  });
}

interface ShowcasePill {
  mesh: THREE.Mesh;
  width: number;
  height: number;
}

const PILL_FONT_SIZE = 42;
const PILL_HEIGHT = 96;
const PILL_INSET = 44;

function measurePillText(text: string): number {
  const scratch = document.createElement('canvas').getContext('2d');
  if (!scratch) {
    return text.length * PILL_FONT_SIZE * 0.6;
  }
  scratch.font = `700 ${PILL_FONT_SIZE}px system-ui, -apple-system, sans-serif`;
  return Math.ceil(scratch.measureText(text).width);
}

function createPill(
  world: FarmWorld,
  text: string,
  worldHeight: number,
): ShowcasePill {
  // Size the canvas to the measured label so text never clips or stretches;
  // the plane keeps the same aspect ratio as the canvas.
  const pillWidth = Math.max(PILL_HEIGHT, measurePillText(text) + PILL_INSET);
  const canvas = document.createElement('canvas');
  canvas.width = pillWidth;
  canvas.height = PILL_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas is unavailable');
  }
  ctx.font = `700 ${PILL_FONT_SIZE}px system-ui, -apple-system, sans-serif`;
  const inset = 4;
  ctx.fillStyle = '#fff7e0';
  ctx.beginPath();
  ctx.roundRect(
    inset,
    inset,
    pillWidth - inset * 2,
    PILL_HEIGHT - inset * 2,
    (PILL_HEIGHT - inset * 2) / 2,
  );
  ctx.fill();
  ctx.fillStyle = '#3b2a24';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, pillWidth / 2, PILL_HEIGHT / 2 + 2);

  const sprite = createCanvasSprite(world.gl, canvas);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sprite.material);
  const width = worldHeight * (pillWidth / PILL_HEIGHT);
  mesh.scale.set(width, worldHeight, 1);
  mesh.renderOrder = 10;
  return { mesh, width, height: worldHeight };
}

export interface ShowcaseLabelOptions {
  rowLabel: (row: ShowcaseRowId) => string;
  columnLabel: (level: number) => string;
  objectLabel: string;
}

/**
 * Column headers stay fixed at the top of the grid; row labels travel with
 * their row and are re-pinned to the left label column.
 */
export function createShowcaseLabels(
  world: FarmWorld,
  rows: ShowcaseRowView[],
  options: ShowcaseLabelOptions,
): void {
  const headerY = getHeaderY();
  // Header pills sit in front of the row shelves so rows sliding past during
  // scroll animation pass behind the labels instead of covering them.
  const headerZ = 3;
  const objectPill = createPill(world, options.objectLabel, 0.56);
  objectPill.mesh.position.set(LABEL_COLUMN_X, headerY, headerZ);
  world.scene.add(objectPill.mesh);

  for (let level = 1; level <= SHOWCASE_MAX_LEVELS; level += 1) {
    const pill = createPill(world, options.columnLabel(level), 0.56);
    pill.mesh.position.set(getShowcaseLevelX(level), headerY, headerZ);
    world.scene.add(pill.mesh);
  }

  for (const row of rows) {
    const pill = createPill(world, options.rowLabel(row.id), 0.52);
    pill.mesh.position.set(LABEL_COLUMN_X, 0.35, 1.4);
    row.group.add(pill.mesh);
  }
}

export interface ShowcaseCamera {
  camera: THREE.PerspectiveCamera;
  updateAspect(aspect: number): void;
}

const SHOWCASE_FOV = 40;

export function createShowcaseCamera(aspect = 16 / 9): ShowcaseCamera {
  const camera = new THREE.PerspectiveCamera(SHOWCASE_FOV, aspect, 0.1, 200);
  const gridWidth = getGridWidth();
  const top = getHeaderY() + 0.55;
  const bottom = getRowSlotY(SHOWCASE_VISIBLE_ROWS - 1) - CELL_RADIUS - 0.5;
  const gridHeight = top - bottom;
  const centerY = (top + bottom) / 2;
  const centerX = getShowcaseGridCenterX();

  const fit = (currentAspect: number) => {
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const distanceHeight = gridHeight / (2 * Math.tan(vFov / 2));
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * currentAspect);
    const distanceWidth = gridWidth / (2 * Math.tan(hFov / 2));
    const distance = Math.max(distanceHeight, distanceWidth) * 1.08;
    camera.position.set(centerX, centerY, distance);
    camera.lookAt(centerX, centerY, 0);
  };
  fit(aspect);
  return {
    camera,
    updateAspect(nextAspect) {
      camera.aspect = nextAspect;
      camera.updateProjectionMatrix();
      fit(nextAspect);
    },
  };
}

export interface ShowcaseSceneHandle {
  resize(width: number, height: number): void;
  /** Scrolls by whole rows; positive moves down (toward later rows). */
  scrollBy(rows: number): void;
  destroy(): void;
}

export interface ShowcaseSceneOptions {
  rowLabel: (row: ShowcaseRowId) => string;
  columnLabel: (level: number) => string;
  objectLabel: string;
}

interface ScrollRow {
  group: THREE.Group;
  targetY: number;
}

/** Rows outside the three visible slots only render while sliding in/out. */
const MAX_OFF_WINDOW_ROWS = 1;

function getEntrySlot(direction: number): number {
  return direction > 0 ? -1 : SHOWCASE_VISIBLE_ROWS;
}

/**
 * Keeps the showcase grid to three visible rows at rest and animates rows
 * toward their new slots when scrolled. Rows that were already on screen ease
 * from their previous slot; rows newly entering start just outside the grid.
 */
function createShowcaseScroller(rows: ScrollRow[]) {
  let scrollWindow = createScrollWindow(rows.length);
  const rowY = rows.map((_, index) => getRowSlotY(index));
  const rowSlots = rows.map((_, index) => index);

  const applyScroll = (direction = 0) => {
    rows.forEach((row, index) => {
      const slot = index - scrollWindow.topRow;
      const isNearby =
        slot >= -MAX_OFF_WINDOW_ROWS &&
        slot < SHOWCASE_VISIBLE_ROWS + MAX_OFF_WINDOW_ROWS;
      if (!isNearby) {
        row.group.visible = false;
        return;
      }
      const previousSlot = rowSlots[index] ?? slot;
      rowSlots[index] = slot;
      row.targetY = getRowSlotY(slot);
      const wasRendered = row.group.visible;
      row.group.visible = true;
      if (!wasRendered) {
        rowY[index] = getRowSlotY(getEntrySlot(direction));
      } else if (direction !== 0 && previousSlot !== slot) {
        rowY[index] = getRowSlotY(previousSlot);
      }
      row.group.position.y = rowY[index] ?? row.targetY;
    });
  };
  applyScroll();

  const update = (delta: number) => {
    const ease = 1 - Math.exp(-12 * delta);
    rows.forEach((row, index) => {
      if (!row.group.visible) return;
      const current = rowY[index] ?? 0;
      const next = current + (row.targetY - current) * ease;
      const settled = Math.abs(next - row.targetY) < 0.005;
      rowY[index] = settled ? row.targetY : next;
      row.group.position.y = rowY[index];
      const slot = index - scrollWindow.topRow;
      const inWindow = slot >= 0 && slot < SHOWCASE_VISIBLE_ROWS;
      if (settled && !inWindow) {
        row.group.visible = false;
      }
    });
  };

  const scrollBy = (deltaRows: number): boolean => {
    const next = scrollWindowBy(scrollWindow, deltaRows);
    if (next === scrollWindow) {
      return false;
    }
    const direction = next.topRow - scrollWindow.topRow;
    scrollWindow = next;
    applyScroll(direction);
    return true;
  };

  return { scrollBy, update };
}

export function createShowcaseScene(
  canvas: HTMLCanvasElement,
  options: ShowcaseSceneOptions,
): ShowcaseSceneHandle {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const world = createFarmWorld(renderer);
  world.scene.background = new THREE.Color('#d7e8ef');

  const directional = new THREE.DirectionalLight(0xffffff, 1.5);
  directional.position.set(10, 16, 22);
  directional.target.position.set(0, 0, 0);
  directional.castShadow = true;
  directional.shadow.mapSize.set(2048, 2048);
  directional.shadow.camera.near = 1;
  directional.shadow.camera.far = 80;
  directional.shadow.camera.left = -16;
  directional.shadow.camera.right = 16;
  directional.shadow.camera.top = 14;
  directional.shadow.camera.bottom = -14;
  directional.shadow.bias = -0.0008;
  world.scene.add(directional);
  world.scene.add(directional.target);
  world.scene.add(new THREE.HemisphereLight(0xffffff, 0x4a6b3d, 0.9));
  world.scene.add(new THREE.AmbientLight(0xffffff, 0.35));

  const rows = buildShowcaseRows(world);

  // A thin shelf strip under every row grounds the models and catches shadows.
  const shelfLeft = LABEL_COLUMN_X - LABEL_HALF_WIDTH;
  const shelfRight = getShowcaseLevelX(SHOWCASE_MAX_LEVELS) + CELL_RADIUS + 0.2;
  const shelfWidth = shelfRight - shelfLeft;
  const shelfCenterX = (shelfLeft + shelfRight) / 2;
  for (const row of rows) {
    const shelf = addMesh(renderer, {
      parent: row.group,
      geometry: world.geometries.box,
      program: world.materials.path,
      position: [shelfCenterX, -0.06, 0],
      scale: [shelfWidth, 0.1, 2.7],
      castShadow: false,
    });
    shelf.receiveShadow = true;
  }

  createShowcaseLabels(world, rows, {
    rowLabel: options.rowLabel,
    columnLabel: options.columnLabel,
    objectLabel: options.objectLabel,
  });

  const scroller = createShowcaseScroller(rows);

  const cameraRig = createShowcaseCamera(
    Math.max(canvas.clientWidth, 1) / Math.max(canvas.clientHeight, 1),
  );

  let rafId = 0;
  let lastTime = performance.now();
  let elapsed = 0;
  const render = (now: number) => {
    const delta = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    elapsed += delta;
    scroller.update(delta);
    for (const row of rows) {
      if (!row.group.visible) continue;
      for (const cell of row.cells) {
        cell.root.rotation.y = elapsed * ROTATION_SPEED;
      }
    }
    renderer.render(world.scene, cameraRig.camera);
    rafId = window.requestAnimationFrame(render);
  };
  rafId = window.requestAnimationFrame(render);

  return {
    resize(width, height) {
      if (width <= 0 || height <= 0) return;
      renderer.setSize(width, height, false);
      cameraRig.updateAspect(width / height);
    },
    scrollBy(deltaRows) {
      scroller.scrollBy(deltaRows);
    },
    destroy() {
      window.cancelAnimationFrame(rafId);
      for (const row of rows) {
        row.group.removeFromParent();
      }
      renderer.dispose();
    },
  };
}
