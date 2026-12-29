import * as THREE from 'three';
import { renderConfig } from '#/config';
import {
  FARM_MAP_TILE_EXTENTS,
  TILE_SIZE,
  tileCenterX,
  tileCenterZ,
} from '#/game';
import type { FarmWorld } from '#/render/core/world';
import {
  GRID_LABEL_CELL_PIXELS,
  GRID_LABEL_FONT,
  GRID_LABEL_OPACITY,
  GRID_LABEL_Y,
  GRID_LINE_PIXELS,
  GRID_TEXTURE_SIZE,
  GRID_Y,
} from './overlay-types';

/**
 * Whole-tile debug grid bounds covering the full editable map (farm plus the
 * fence perimeter, jagged side apron, customer pavement and road) with one
 * empty border tile on every side so void-fill edits remain reachable.
 */
export const DEBUG_GRID_TILE_BOUNDS = {
  minTX: Math.floor(FARM_MAP_TILE_EXTENTS.minTX) - 1,
  maxTX: Math.ceil(FARM_MAP_TILE_EXTENTS.maxTX) + 1,
  minTZ: Math.floor(FARM_MAP_TILE_EXTENTS.minTZ) - 1,
  maxTZ: Math.ceil(FARM_MAP_TILE_EXTENTS.maxTZ) + 1,
} as const;

export interface GridCellLabel {
  tx: number;
  tz: number;
  text: string;
  /** Zero-based grid column from the map's west edge. */
  col: number;
  /** Zero-based grid row from the map's north edge. */
  row: number;
  /** World-space cell centre. */
  x: number;
  z: number;
}

/**
 * Enumerates every 1×1 debug-grid cell with its absolute tile coordinate and
 * the label text shown by the redpill debug grid.
 */
export function getGridCellLabels(
  bounds: typeof DEBUG_GRID_TILE_BOUNDS = DEBUG_GRID_TILE_BOUNDS,
): GridCellLabel[] {
  const labels: GridCellLabel[] = [];
  for (let tz = bounds.minTZ; tz < bounds.maxTZ; tz += 1) {
    for (let tx = bounds.minTX; tx < bounds.maxTX; tx += 1) {
      labels.push({
        tx,
        tz,
        text: `(${tx}, ${tz})`,
        col: tx - bounds.minTX,
        row: tz - bounds.minTZ,
        x: tileCenterX(tx),
        z: tileCenterZ(tz),
      });
    }
  }
  return labels;
}

/**
 * Transparent tile canvas with a line along its south and west edges.
 * Repeating it once per 1×1 tile draws every tile seam of the farm grid.
 */
function createGridTexture(): THREE.CanvasTexture {
  const size = GRID_TEXTURE_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(244, 240, 230, 0.55)';
    ctx.lineWidth = GRID_LINE_PIXELS;
    ctx.beginPath();
    ctx.moveTo(GRID_LINE_PIXELS / 2, 0);
    ctx.lineTo(GRID_LINE_PIXELS / 2, size);
    ctx.moveTo(0, GRID_LINE_PIXELS / 2);
    ctx.lineTo(size, GRID_LINE_PIXELS / 2);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function getDebugGridWorldRect() {
  const minX = DEBUG_GRID_TILE_BOUNDS.minTX * TILE_SIZE;
  const maxX = DEBUG_GRID_TILE_BOUNDS.maxTX * TILE_SIZE;
  const minZ = DEBUG_GRID_TILE_BOUNDS.minTZ * TILE_SIZE;
  const maxZ = DEBUG_GRID_TILE_BOUNDS.maxTZ * TILE_SIZE;
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    width: maxX - minX,
    depth: maxZ - minZ,
    cx: (minX + maxX) / 2,
    cz: (minZ + maxZ) / 2,
  };
}

export function createGrid(world: FarmWorld, parent: THREE.Group): THREE.Mesh {
  const { geometries } = world;
  const { width, depth, cx, cz } = getDebugGridWorldRect();
  const texture = createGridTexture();
  texture.repeat.set(width / TILE_SIZE, depth / TILE_SIZE);
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  material.userData.eggTowerOwned = true;
  // Reuse the unit ground plane rotated flat; scale to the map grid bounds.
  const mesh = new THREE.Mesh(geometries.ground, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(cx, GRID_Y, cz);
  mesh.scale.set(
    width / renderConfig.world.groundWidth,
    depth / renderConfig.world.groundDepth,
    1,
  );
  parent.add(mesh);
  return mesh;
}

/**
 * One canvas covering the whole map grid, with every cell's tile coordinate
 * drawn near its centre. The texture is mapped 1:1 onto the plane rather than
 * repeated, so neighbouring cells keep distinct labels.
 */
export function createGridLabelTexture(): THREE.CanvasTexture {
  const cols = DEBUG_GRID_TILE_BOUNDS.maxTX - DEBUG_GRID_TILE_BOUNDS.minTX;
  const rows = DEBUG_GRID_TILE_BOUNDS.maxTZ - DEBUG_GRID_TILE_BOUNDS.minTZ;
  const cell = GRID_LABEL_CELL_PIXELS;
  const canvas = document.createElement('canvas');
  canvas.width = cols * cell;
  canvas.height = rows * cell;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = GRID_LABEL_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(18, 22, 18, 0.82)';
    ctx.fillStyle = 'rgba(244, 240, 230, 0.92)';
    for (const label of getGridCellLabels()) {
      const x = (label.col + 0.5) * cell;
      const y = (label.row + 0.5) * cell;
      ctx.strokeText(label.text, x, y);
      ctx.fillText(label.text, x, y);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createGridLabels(
  world: FarmWorld,
  parent: THREE.Group,
): THREE.Mesh {
  const { geometries } = world;
  const { width, depth, cx, cz } = getDebugGridWorldRect();
  const material = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: GRID_LABEL_OPACITY,
    depthWrite: false,
    toneMapped: false,
  });
  material.userData.eggTowerOwned = true;
  // Reuse the unit ground plane rotated flat; scale to the map grid bounds.
  const mesh = new THREE.Mesh(geometries.ground, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(cx, GRID_LABEL_Y, cz);
  mesh.scale.set(
    width / renderConfig.world.groundWidth,
    depth / renderConfig.world.groundDepth,
    1,
  );
  mesh.renderOrder = 2;
  mesh.visible = false;
  parent.add(mesh);
  return mesh;
}
