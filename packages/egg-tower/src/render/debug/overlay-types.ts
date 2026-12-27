import type * as THREE from 'three';
import type { RedpillNavLayer } from './redpill-nav';

export interface DebugOverlay {
  group: THREE.Group;
  /** 1×1 tile grid spanning the full editable map extents. */
  grid: THREE.Mesh;
  /** Per-cell tile coordinate labels drawn over the grid seam mesh. */
  gridLabels: THREE.Mesh;
  /** Lazily builds the coordinate label texture on first redpill activation. */
  ensureGridLabels: () => void;
  /** Diagonal-strike hatched fills marking unwalkable building footprints. */
  obstacleFills: ObstacleHatch[];
  pathSegments: THREE.Mesh[];
  pathMarkers: THREE.Mesh[];
  padBoxes: ObstacleBox[];
  /** Four farm-bounds edge meshes (north, south, west, east). */
  rings: THREE.Mesh[];
  /** Square following the worker's feet position. */
  workerMarker: THREE.Mesh;
  /** Ground rectangle the camera clamp keeps the view inside. */
  cameraClampBox: ObstacleBox;
  /** Ground footprint of the fitted sun shadow frustum. */
  shadowFootprint: THREE.Mesh;
  /** Nav permission quads (walk/drive/swim/blocked) from the unified nav grid. */
  navLayer: RedpillNavLayer;
}

export interface ObstacleBox {
  meshes: [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh];
}

export interface ObstacleHatch {
  mesh: THREE.Mesh;
  texture: THREE.CanvasTexture;
}

/** Caps enough for the full farm: ~31 colliders and ~22 unlocked pads. */
export const MAX_OBSTACLE_BOXES = 48;
export const MAX_PATH_SEGMENTS = 64;
export const MAX_PATH_MARKERS = 64;
export const MAX_PAD_BOXES = 64;
export const LINE_Y = 0.08;
export const LINE_HEIGHT = 0.025;
export const LINE_THICKNESS = 0.08;
export const HATCH_Y = 0.045;
export const HATCH_TILE = 0.36;
export const GRID_Y = 0.03;
export const GRID_TEXTURE_SIZE = 128;
export const GRID_LINE_PIXELS = 2;
export const GRID_LABEL_Y = GRID_Y + 0.005;
export const GRID_LABEL_CELL_PIXELS = 56;
export const GRID_LABEL_FONT_SIZE = 10;
export const GRID_LABEL_OPACITY = 0.75;
export const GRID_LABEL_FONT = `700 ${GRID_LABEL_FONT_SIZE}px system-ui, -apple-system, sans-serif`;
