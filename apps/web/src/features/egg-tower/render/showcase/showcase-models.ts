import * as THREE from 'three';
import {
  COOP_UPGRADE_MAX_LEVEL,
  DAIRY_MAX_LEVEL,
  DATA_CENTER_MAX_LEVEL,
  KITCHEN_MAX_LEVEL,
  SILO_MAX_LEVEL,
} from '../../game';
import type { FarmWorld } from '../core/world';
import {
  createBakery,
  createDairy,
  createSilo,
} from '../models/buildings-farm';
import { createCornPlantMesh } from '../models/corn-model';
import { createDataCenter, syncDataCenter } from '../models/datacenter';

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
  | 'corn'
  | 'harvester';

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
  { id: 'tower', levels: DATA_CENTER_MAX_LEVEL },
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
  { id: 'harvester', levels: 1 },
];

export const SHOWCASE_MAX_LEVELS = Math.max(
  ...SHOWCASE_ROWS.map((row) => row.levels),
);

export interface ShowcaseRawCell {
  model: THREE.Group;
  level: number;
}

function buildTowerCells(world: FarmWorld): ShowcaseRawCell[] {
  return Array.from({ length: DATA_CENTER_MAX_LEVEL }, (_, index) => {
    const level = index + 1;
    const view = createDataCenter(world);
    view.root.position.set(0, 0, 0);
    syncDataCenter(view, level, 0, 0);
    return { model: view.root, level };
  });
}

function cloneAcrossLevels(
  source: THREE.Group,
  levels: number,
): ShowcaseRawCell[] {
  source.position.set(0, 0, 0);
  source.visible = true;
  return Array.from({ length: levels }, (_, index) => ({
    model: index === 0 ? source : source.clone(true),
    level: index + 1,
  }));
}

function buildSiloCells(world: FarmWorld): ShowcaseRawCell[] {
  return Array.from({ length: SILO_MAX_LEVEL }, (_, index) => {
    const level = index + 1;
    const view = createSilo(world);
    view.root.position.set(0, 0, 0);
    view.root.visible = true;
    view.tiers.forEach((tier, tierIndex) => {
      tier.visible = tierIndex < level;
    });
    view.cornStack.forEach((cob, cobIndex) => {
      cob.visible = cobIndex < 4;
    });
    return { model: view.root, level };
  });
}

function buildDairyCells(world: FarmWorld): ShowcaseRawCell[] {
  const view = createDairy(world);
  view.root.visible = true;
  view.milkCans.forEach((can, index) => {
    can.visible = index < 2;
  });
  return cloneAcrossLevels(view.root, DAIRY_MAX_LEVEL);
}

function buildCornCell(world: FarmWorld): ShowcaseRawCell[] {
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

/** Builds the model variants for one showcase row. */
export function buildShowcaseRawCells(
  world: FarmWorld,
  row: ShowcaseRow,
): ShowcaseRawCell[] {
  switch (row.id) {
    case 'tower':
      return buildTowerCells(world);
    case 'silo':
      return buildSiloCells(world);
    case 'dairy':
      return buildDairyCells(world);
    case 'bakery': {
      const view = createBakery(world);
      view.root.position.set(0, 0, 0);
      view.root.visible = true;
      view.ovenGlow.visible = true;
      return [{ model: view.root, level: 1 }];
    }
    case 'corn':
      return buildCornCell(world);
    default:
      return [{ model: new THREE.Group(), level: 1 }];
  }
}

/** Showcase slot radius used to normalize oversized variants. */
const SHOWCASE_CELL_RADIUS = 1.22;
/** Maximum rendered model height inside a row slot. */
const SHOWCASE_MAX_HEIGHT = 2.6;

/**
 * Centers a model on its slot origin (bottom center) and shrinks oversized
 * models so every variant fits the cell radius while spinning in place.
 */
export function fitModelInSlot(model: THREE.Group): void {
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
  // Keep tall variants (the 5-storey tower) shorter than the row spacing so
  // they do not collide with the rows above/below while scrolling.
  const horizontalScale =
    radius > SHOWCASE_CELL_RADIUS ? SHOWCASE_CELL_RADIUS / radius : 1;
  const heightScale =
    size.y > SHOWCASE_MAX_HEIGHT ? SHOWCASE_MAX_HEIGHT / size.y : 1;
  const scale = Math.min(horizontalScale, heightScale);
  model.scale.multiplyScalar(scale);
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
}
