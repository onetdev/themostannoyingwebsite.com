import * as THREE from 'three';
import {
  COOP_UPGRADE_MAX_LEVEL,
  DAIRY_MAX_LEVEL,
  DATA_CENTER_MAX_LEVEL,
  KITCHEN_MAX_LEVEL,
  SILO_MAX_LEVEL,
} from '../../game';

export type ShowcaseRowId =
  | 'coop'
  | 'barn'
  | 'datacenter'
  | 'silo'
  | 'dairy'
  | 'bakery'
  | 'stand'
  | 'trash'
  | 'worker'
  | 'employee'
  | 'customer'
  | 'weasel'
  | 'cow'
  | 'wheat'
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
  { id: 'datacenter', levels: DATA_CENTER_MAX_LEVEL },
  { id: 'silo', levels: SILO_MAX_LEVEL },
  // Cattle-area display name; GLB files stay `dairy-l1..l3` (no file rename).
  { id: 'dairy', levels: DAIRY_MAX_LEVEL },
  { id: 'bakery', levels: 1 },
  { id: 'stand', levels: 1 },
  { id: 'trash', levels: 1 },
  { id: 'worker', levels: 1 },
  { id: 'employee', levels: 5 },
  { id: 'customer', levels: 4 },
  { id: 'weasel', levels: 1 },
  { id: 'cow', levels: 1 },
  { id: 'wheat', levels: 1 },
  { id: 'harvester', levels: 1 },
];

export const SHOWCASE_MAX_LEVELS = Math.max(
  ...SHOWCASE_ROWS.map((row) => row.levels),
);

/** Every showcase row loads its authored GLB variant directly. */
export function getShowcaseVariantName(
  row: ShowcaseRow,
  level: number,
): string {
  return row.levels > 1 ? `${row.id}-l${level}.glb` : `${row.id}.glb`;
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
  // Keep tall variants (the 5-strip data center) shorter than the row spacing so
  // they do not collide with the rows above/below while scrolling.
  const horizontalScale =
    radius > SHOWCASE_CELL_RADIUS ? SHOWCASE_CELL_RADIUS / radius : 1;
  const heightScale =
    size.y > SHOWCASE_MAX_HEIGHT ? SHOWCASE_MAX_HEIGHT / size.y : 1;
  const scale = Math.min(horizontalScale, heightScale);
  model.scale.multiplyScalar(scale);
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
}
