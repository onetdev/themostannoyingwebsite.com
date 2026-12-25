import * as THREE from 'three';
import {
  AUTOMATION_ORDER,
  type AutomationId,
  FARM_BOUNDS,
  FARM_MAP_TILE_EXTENTS,
  type GameState,
  getActiveObstacles,
  getCoopFrontPoint,
  getDairyGatePoint,
  getPurchaseStations,
  getTrashPoint,
  isEmployeeActive,
  STATION_POINTS,
  TILE_SIZE,
  tileCenterX,
  tileCenterZ,
  type Vec2,
  WORKER_RADIUS,
} from '../game';
import { addMesh } from './core/mesh';
import { type FarmWorld, GROUND_DEPTH, GROUND_WIDTH } from './core/world';
import {
  createRedpillNavLayer,
  type RedpillNavLayer,
} from './debug/redpill-nav';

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

interface ObstacleBox {
  meshes: [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh];
}

interface ObstacleHatch {
  mesh: THREE.Mesh;
  texture: THREE.CanvasTexture;
}

/** Caps enough for the full farm: ~31 colliders and ~22 unlocked pads. */
const MAX_OBSTACLE_BOXES = 48;
const MAX_PATH_SEGMENTS = 64;
const MAX_PATH_MARKERS = 64;
const MAX_PAD_BOXES = 64;
const LINE_Y = 0.08;
const LINE_HEIGHT = 0.025;
const LINE_THICKNESS = 0.08;
const HATCH_Y = 0.045;
const HATCH_TILE = 0.36;
const GRID_Y = 0.03;
const GRID_TEXTURE_SIZE = 128;
const GRID_LINE_PIXELS = 2;
const GRID_LABEL_Y = GRID_Y + 0.005;
const GRID_LABEL_CELL_PIXELS = 56;
const GRID_LABEL_FONT_SIZE = 10;
const GRID_LABEL_OPACITY = 0.75;
const GRID_LABEL_FONT = `700 ${GRID_LABEL_FONT_SIZE}px system-ui, -apple-system, sans-serif`;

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

function createBoxOutline(
  world: FarmWorld,
  parent: THREE.Group,
  color: THREE.Material,
): ObstacleBox {
  const { gl, geometries } = world;
  const make = () =>
    addMesh(gl, {
      parent,
      geometry: geometries.box,
      program: color,
      position: [0, LINE_Y, 0],
      scale: [0.01, LINE_HEIGHT, LINE_THICKNESS],
    });
  return { meshes: [make(), make(), make(), make()] };
}

function setBoxOutline(
  box: ObstacleBox,
  rect: { minX: number; maxX: number; minZ: number; maxZ: number },
): void {
  const { minX, maxX, minZ, maxZ } = rect;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const width = Math.max(0.02, maxX - minX);
  const depth = Math.max(0.02, maxZ - minZ);
  const [north, south, west, east] = box.meshes;
  north?.position.set(cx, LINE_Y, minZ);
  north?.scale.set(width + LINE_THICKNESS, LINE_HEIGHT, LINE_THICKNESS);
  south?.position.set(cx, LINE_Y, maxZ);
  south?.scale.set(width + LINE_THICKNESS, LINE_HEIGHT, LINE_THICKNESS);
  west?.position.set(minX, LINE_Y, cz);
  west?.scale.set(LINE_THICKNESS, LINE_HEIGHT, depth);
  east?.position.set(maxX, LINE_Y, cz);
  east?.scale.set(LINE_THICKNESS, LINE_HEIGHT, depth);
}

function setBoxOutlineVisible(box: ObstacleBox, visible: boolean): void {
  for (const mesh of box.meshes) {
    mesh.visible = visible;
  }
}

/**
 * Repeating diagonal-stripe canvas texture used to hatch unwalkable building
 * footprints in the redpill debug overlay. Transparent between the stripes so
 * the building silhouette stays readable underneath.
 */
function createHatchTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(224, 69, 58, 0.78)';
    ctx.lineWidth = 9;
    // Two parallel diagonal strikes wrap seamlessly around the tile.
    ctx.beginPath();
    ctx.moveTo(-size / 2, size * 1.5);
    ctx.lineTo(size * 1.5, -size / 2);
    ctx.moveTo(-size / 2, size * 0.5);
    ctx.lineTo(size * 0.5, -size / 2);
    ctx.moveTo(size * 0.5, size * 1.5);
    ctx.lineTo(size * 1.5, size * 0.5);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createObstacleHatch(
  world: FarmWorld,
  parent: THREE.Group,
): ObstacleHatch {
  const { geometries } = world;
  const texture = createHatchTexture();
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  material.userData.eggTowerOwned = true;
  // Reuse the unit ground plane rotated flat; scale to each footprint.
  const mesh = new THREE.Mesh(geometries.ground, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, HATCH_Y, 0);
  mesh.visible = false;
  mesh.renderOrder = 1;
  parent.add(mesh);
  // Keep the material on the mesh so `mesh.material.dispose()` runs on clear.
  return { mesh, texture };
}

function setObstacleHatch(
  hatch: ObstacleHatch,
  rect: { minX: number; maxX: number; minZ: number; maxZ: number },
): void {
  const width = Math.max(0.02, rect.maxX - rect.minX);
  const depth = Math.max(0.02, rect.maxZ - rect.minZ);
  const cx = (rect.minX + rect.maxX) / 2;
  const cz = (rect.minZ + rect.maxZ) / 2;
  hatch.mesh.position.set(cx, HATCH_Y, cz);
  hatch.mesh.scale.set(width / GROUND_WIDTH, depth / GROUND_DEPTH, 1);
  hatch.texture.repeat.set(
    Math.max(1, Math.round(width / HATCH_TILE)),
    Math.max(1, Math.round(depth / HATCH_TILE)),
  );
  hatch.texture.needsUpdate = true;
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

function createGrid(world: FarmWorld, parent: THREE.Group): THREE.Mesh {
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
  mesh.scale.set(width / GROUND_WIDTH, depth / GROUND_DEPTH, 1);
  parent.add(mesh);
  return mesh;
}

/**
 * One canvas covering the whole map grid, with every cell's tile coordinate
 * drawn near its centre. The texture is mapped 1:1 onto the plane rather than
 * repeated, so neighbouring cells keep distinct labels.
 */
function createGridLabelTexture(): THREE.CanvasTexture {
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

function createGridLabels(world: FarmWorld, parent: THREE.Group): THREE.Mesh {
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
  mesh.scale.set(width / GROUND_WIDTH, depth / GROUND_DEPTH, 1);
  mesh.renderOrder = 2;
  mesh.visible = false;
  parent.add(mesh);
  return mesh;
}

export function createDebugOverlay(world: FarmWorld): DebugOverlay {
  const { gl, geometries, materials } = world;
  const group = new THREE.Group();
  group.visible = false;
  world.scene.add(group);

  const grid = createGrid(world, group);
  const gridLabels = createGridLabels(world, group);
  let gridLabelsBuilt = false;
  const ensureGridLabels = () => {
    if (!gridLabelsBuilt) {
      gridLabelsBuilt = true;
      const material = gridLabels.material as THREE.MeshBasicMaterial;
      material.map = createGridLabelTexture();
      material.needsUpdate = true;
    }
    gridLabels.visible = true;
  };

  const obstacleFills: ObstacleHatch[] = [];
  for (let index = 0; index < MAX_OBSTACLE_BOXES; index += 1) {
    const hatch = createObstacleHatch(world, group);
    hatch.mesh.visible = false;
    obstacleFills.push(hatch);
  }

  const padBoxes: ObstacleBox[] = [];
  for (let index = 0; index < MAX_PAD_BOXES; index += 1) {
    const box = createBoxOutline(world, group, materials.dataCenterGlassLit);
    setBoxOutlineVisible(box, false);
    padBoxes.push(box);
  }

  const pathSegments: THREE.Mesh[] = [];
  for (let index = 0; index < MAX_PATH_SEGMENTS; index += 1) {
    const segment = addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: materials.dataCenterGlass,
      position: [0, LINE_Y + 0.01, 0],
      scale: [LINE_THICKNESS, LINE_HEIGHT, 0.05],
    });
    segment.visible = false;
    pathSegments.push(segment);
  }

  const pathMarkers: THREE.Mesh[] = [];
  for (let index = 0; index < MAX_PATH_MARKERS; index += 1) {
    const marker = addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: materials.duck,
      position: [0, LINE_Y + 0.02, 0],
      scale: [0.16, LINE_HEIGHT, 0.16],
    });
    marker.visible = false;
    pathMarkers.push(marker);
  }

  // Walkable farm bounds outline and the worker footprint square.
  const rings: THREE.Mesh[] = [];
  const farmOutline = new THREE.Group();
  group.add(farmOutline);
  const width = FARM_BOUNDS.maxX - FARM_BOUNDS.minX;
  const depth = FARM_BOUNDS.maxZ - FARM_BOUNDS.minZ;
  const cx = (FARM_BOUNDS.minX + FARM_BOUNDS.maxX) / 2;
  const cz = (FARM_BOUNDS.minZ + FARM_BOUNDS.maxZ) / 2;
  for (const [x, z, sx, sz] of [
    [cx, FARM_BOUNDS.minZ, width, LINE_THICKNESS],
    [cx, FARM_BOUNDS.maxZ, width, LINE_THICKNESS],
    [FARM_BOUNDS.minX, cz, LINE_THICKNESS, depth],
    [FARM_BOUNDS.maxX, cz, LINE_THICKNESS, depth],
  ] as const) {
    rings.push(
      addMesh(gl, {
        parent: farmOutline,
        geometry: geometries.box,
        program: materials.star,
        position: [x, LINE_Y, z],
        scale: [sx, LINE_HEIGHT, sz],
      }),
    );
  }
  const workerMarker = addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.duck,
    position: [0, LINE_Y + 0.02, 0],
    scale: [WORKER_RADIUS * 2, LINE_HEIGHT, WORKER_RADIUS * 2],
  });
  workerMarker.visible = false;

  // Camera clamp bounds and shadow footprint, so the clamp rule and the fitted
  // shadow frustum can be eyeballed in-game instead of trusted on paper.
  const cameraClampBox = createBoxOutline(
    world,
    group,
    materials.dataCenterGlassLit,
  );
  setBoxOutline(cameraClampBox, FARM_BOUNDS);
  setBoxOutlineVisible(cameraClampBox, false);

  const shadowFootprintMaterial = new THREE.MeshBasicMaterial({
    color: 0x7fd4ff,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    toneMapped: false,
  });
  shadowFootprintMaterial.userData.eggTowerOwned = true;
  const shadowFootprint = new THREE.Mesh(
    geometries.ground,
    shadowFootprintMaterial,
  );
  shadowFootprint.rotation.x = -Math.PI / 2;
  shadowFootprint.position.set(0, HATCH_Y - 0.005, 0);
  shadowFootprint.renderOrder = 1;
  shadowFootprint.visible = false;
  group.add(shadowFootprint);

  const navLayer = createRedpillNavLayer(group, 5000);

  return {
    group,
    grid,
    gridLabels,
    ensureGridLabels,
    obstacleFills,
    pathSegments,
    pathMarkers,
    padBoxes,
    rings,
    workerMarker,
    cameraClampBox,
    shadowFootprint,
    navLayer,
  };
}

function segmentController(segments: readonly THREE.Mesh[]) {
  let count = 0;
  return {
    set(from: Vec2, to: Vec2): void {
      const segment = segments[count];
      if (!segment) {
        return;
      }
      count += 1;
      const dx = to.x - from.x;
      const dz = to.z - from.z;
      const length = Math.hypot(dx, dz);
      segment.visible = true;
      segment.position.set(
        (from.x + to.x) / 2,
        LINE_Y + 0.01,
        (from.z + to.z) / 2,
      );
      // Overlap slightly past each endpoint so corners join into one line.
      const lengthPlus = Math.max(0.12, length + LINE_THICKNESS);
      segment.scale.set(LINE_THICKNESS, LINE_HEIGHT, lengthPlus);
      segment.rotation.y = Math.atan2(dx, dz);
    },
    finish(): void {
      for (; count < segments.length; count += 1) {
        const segment = segments[count];
        if (segment) {
          segment.visible = false;
        }
      }
    },
  };
}

function markerController(markers: readonly THREE.Mesh[]) {
  let count = 0;
  return {
    set(point: Vec2, size = 0.16): void {
      const marker = markers[count];
      if (!marker) {
        return;
      }
      count += 1;
      marker.visible = true;
      marker.position.set(point.x, LINE_Y + 0.02, point.z);
      marker.scale.set(size, LINE_HEIGHT, size);
    },
    finish(): void {
      for (; count < markers.length; count += 1) {
        const marker = markers[count];
        if (marker) {
          marker.visible = false;
        }
      }
    },
  };
}

function drawObstacles(overlay: DebugOverlay, state: GameState): void {
  const obstacles = getActiveObstacles(
    state.coops,
    state.dataCenterLevel,
    state.buildings,
    state.truck,
  );
  overlay.obstacleFills.forEach((hatch, index) => {
    const obstacle = obstacles[index];
    hatch.mesh.visible = obstacle !== undefined;
    if (obstacle) {
      setObstacleHatch(hatch, obstacle);
    }
  });
}

function drawPads(overlay: DebugOverlay, state: GameState): void {
  const stations = getPurchaseStations(state).filter(
    (station) => !station.locked,
  );
  overlay.padBoxes.forEach((box, index) => {
    const station = stations[index];
    setBoxOutlineVisible(box, station !== undefined);
    if (!station) {
      return;
    }
    const halfWidth = (station.width ?? station.radius * 2) / 2;
    const halfDepth = (station.depth ?? station.radius * 2) / 2;
    setBoxOutline(box, {
      minX: station.x - halfWidth,
      maxX: station.x + halfWidth,
      minZ: station.z - halfDepth,
      maxZ: station.z + halfDepth,
    });
  });
}

interface PathDrawControllers {
  segments: ReturnType<typeof segmentController>;
  markers: ReturnType<typeof markerController>;
}

function drawActorPath(
  origin: Vec2,
  path: readonly Vec2[],
  { segments, markers }: PathDrawControllers,
): void {
  const points: Vec2[] = [origin, ...path];
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1];
    const to = points[index];
    if (from && to) {
      segments.set(from, to);
    }
  }
  for (const waypoint of path) {
    markers.set(waypoint);
  }
}

function drawEmployeePaths(
  overlay: DebugOverlay,
  state: GameState,
  controllers: PathDrawControllers,
): void {
  void overlay;
  // The player's active click-path (target + waypoints from the nav grid).
  drawActorPath(
    { x: state.worker.x, z: state.worker.z },
    state.worker.path,
    controllers,
  );
  // Hires plus the harvester machine; `isEmployeeActive` gates the machine on
  // its upgrade track the same way the sim does.
  const ids: readonly AutomationId[] = [...AUTOMATION_ORDER, 'harvester'];
  for (const id of ids) {
    if (!isEmployeeActive(state, id)) {
      continue;
    }
    const employee = state.employees[id];
    if (!employee) {
      continue;
    }
    drawActorPath({ x: employee.x, z: employee.z }, employee.path, controllers);
  }
}

function drawTargets(
  state: GameState,
  markers: ReturnType<typeof markerController>,
): void {
  // Coop service points, kitchen window and stand counter act as AI targets.
  for (const coop of state.coops) {
    if (coop.unlocked && coop.hens > 0) {
      markers.set(getCoopFrontPoint(coop), 0.24);
    }
  }
  markers.set(STATION_POINTS.kitchen, 0.24);
  markers.set(STATION_POINTS.stand, 0.24);
  markers.set(getTrashPoint(), 0.24);
  // Animal gates the Caretaker delivers to, when the yard exists.
  if (state.buildings.chickenArea && state.coops[0]) {
    markers.set(getCoopFrontPoint(state.coops[0]), 0.3);
  }
  if (state.buildings.dairy.built) {
    markers.set(getDairyGatePoint(), 0.3);
  }
  for (const weasel of state.weasels) {
    markers.set({ x: weasel.x, z: weasel.z }, 0.14);
    const coop = state.coops[weasel.targetCoop];
    if (coop) {
      markers.set(getCoopFrontPoint(coop), 0.2);
    }
  }
}

function drawRings(overlay: DebugOverlay, state: GameState): void {
  const { workerMarker } = overlay;
  workerMarker.visible = true;
  workerMarker.position.set(state.worker.x, LINE_Y + 0.02, state.worker.z);
  workerMarker.scale.set(WORKER_RADIUS * 2, LINE_HEIGHT, WORKER_RADIUS * 2);
}

/**
 * Draws the fitted shadow frustum footprint. Kept separate from
 * `syncDebugOverlay` because it needs the light and camera state rather than the
 * simulation state.
 */
export function syncShadowDebugFootprint(
  overlay: DebugOverlay,
  rect: { minX: number; maxX: number; minZ: number; maxZ: number } | null,
): void {
  const visible = rect !== null && overlay.group.visible;
  overlay.shadowFootprint.visible = visible;
  if (!rect) {
    return;
  }
  const width = Math.max(0.02, rect.maxX - rect.minX);
  const depth = Math.max(0.02, rect.maxZ - rect.minZ);
  overlay.shadowFootprint.position.set(
    (rect.minX + rect.maxX) / 2,
    HATCH_Y - 0.005,
    (rect.minZ + rect.maxZ) / 2,
  );
  overlay.shadowFootprint.scale.set(
    width / GROUND_WIDTH,
    depth / GROUND_DEPTH,
    1,
  );
}

export function syncDebugOverlay(
  overlay: DebugOverlay,
  state: GameState,
): void {
  const enabled = state.cheats.debugPaths && !state.gameOver;
  overlay.group.visible = enabled;
  if (!enabled) {
    // `group.visible` already hides the children, but the clamp box state is
    // read back by the shadow sync, so reset it explicitly on the way out.
    setBoxOutlineVisible(overlay.cameraClampBox, false);
    overlay.navLayer.mesh.visible = false;
    return;
  }
  overlay.ensureGridLabels();
  overlay.navLayer.mesh.visible = true;
  overlay.navLayer.rebuild(state);
  drawObstacles(overlay, state);
  drawPads(overlay, state);
  const segments = segmentController(overlay.pathSegments);
  const markers = markerController(overlay.pathMarkers);
  const controllers = { segments, markers };
  drawEmployeePaths(overlay, state, controllers);
  drawTargets(state, markers);
  segments.finish();
  markers.finish();
  drawRings(overlay, state);
  setBoxOutlineVisible(overlay.cameraClampBox, true);
}
