import * as THREE from 'three';
import {
  AUTOMATION_ORDER,
  type AutomationId,
  FARM_BOUNDS,
  type GameState,
  getActiveObstacles,
  getCoopFrontPoint,
  getDairyGatePoint,
  getPurchaseStations,
  getTrashPoint,
  isEmployeeActive,
  STATION_POINTS,
  TILE_SIZE,
  type Vec2,
  WORKER_RADIUS,
} from '../game';
import { addMesh } from './core/mesh';
import { type FarmWorld, GROUND_DEPTH, GROUND_WIDTH } from './core/world';

export interface DebugOverlay {
  group: THREE.Group;
  /** 1×1 tile grid spanning the farm bounds. */
  grid: THREE.Mesh;
  /** Diagonal-strike hatched fills marking unwalkable building footprints. */
  obstacleFills: ObstacleHatch[];
  pathSegments: THREE.Mesh[];
  pathMarkers: THREE.Mesh[];
  padBoxes: ObstacleBox[];
  /** Four farm-bounds edge meshes (north, south, west, east). */
  rings: THREE.Mesh[];
  /** Square following the worker's feet position. */
  workerMarker: THREE.Mesh;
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

function createGrid(world: FarmWorld, parent: THREE.Group): THREE.Mesh {
  const { geometries } = world;
  const width = FARM_BOUNDS.maxX - FARM_BOUNDS.minX;
  const depth = FARM_BOUNDS.maxZ - FARM_BOUNDS.minZ;
  const cx = (FARM_BOUNDS.minX + FARM_BOUNDS.maxX) / 2;
  const cz = (FARM_BOUNDS.minZ + FARM_BOUNDS.maxZ) / 2;
  const texture = createGridTexture();
  texture.repeat.set(width / TILE_SIZE, depth / TILE_SIZE);
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  material.userData.eggTowerOwned = true;
  // Reuse the unit ground plane rotated flat; scale to the farm bounds.
  const mesh = new THREE.Mesh(geometries.ground, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(cx, GRID_Y, cz);
  mesh.scale.set(width / GROUND_WIDTH, depth / GROUND_DEPTH, 1);
  parent.add(mesh);
  return mesh;
}

export function createDebugOverlay(world: FarmWorld): DebugOverlay {
  const { gl, geometries, materials } = world;
  const group = new THREE.Group();
  group.visible = false;
  world.scene.add(group);

  const grid = createGrid(world, group);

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

  return {
    group,
    grid,
    obstacleFills,
    pathSegments,
    pathMarkers,
    padBoxes,
    rings,
    workerMarker,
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

function drawEmployeePaths(
  overlay: DebugOverlay,
  state: GameState,
  segments: ReturnType<typeof segmentController>,
  markers: ReturnType<typeof markerController>,
): void {
  void overlay;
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
    const points: Vec2[] = [{ x: employee.x, z: employee.z }, ...employee.path];
    for (let index = 1; index < points.length; index += 1) {
      const from = points[index - 1];
      const to = points[index];
      if (from && to) {
        segments.set(from, to);
      }
    }
    for (const waypoint of employee.path) {
      markers.set(waypoint);
    }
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

export function syncDebugOverlay(
  overlay: DebugOverlay,
  state: GameState,
): void {
  const enabled = state.cheats.debugPaths && !state.gameOver;
  overlay.group.visible = enabled;
  if (!enabled) {
    return;
  }
  drawObstacles(overlay, state);
  drawPads(overlay, state);
  const segments = segmentController(overlay.pathSegments);
  const markers = markerController(overlay.pathMarkers);
  drawEmployeePaths(overlay, state, segments, markers);
  drawTargets(state, markers);
  segments.finish();
  markers.finish();
  drawRings(overlay, state);
}
