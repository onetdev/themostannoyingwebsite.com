import * as THREE from 'three';
import {
  AUTOMATION_ORDER,
  FARM_BOUNDS,
  type GameState,
  getActiveObstacles,
  getCoopFrontPoint,
  getPurchaseStations,
  getTrashPoint,
  STATION_POINTS,
  type Vec2,
  WORKER_RADIUS,
} from '../game';
import { addMesh } from './mesh';
import type { FarmWorld } from './world';

export interface DebugOverlay {
  group: THREE.Group;
  obstacleBoxes: ObstacleBox[];
  pathSegments: THREE.Mesh[];
  pathMarkers: THREE.Mesh[];
  padBoxes: ObstacleBox[];
  rings: THREE.Mesh[];
}

interface ObstacleBox {
  meshes: [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh];
}

const MAX_OBSTACLE_BOXES = 12;
const MAX_PATH_SEGMENTS = 32;
const MAX_PATH_MARKERS = 20;
const MAX_PAD_BOXES = 16;
const LINE_Y = 0.08;
const LINE_HEIGHT = 0.025;
const LINE_THICKNESS = 0.08;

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

export function createDebugOverlay(world: FarmWorld): DebugOverlay {
  const { gl, geometries, materials } = world;
  const group = new THREE.Group();
  group.visible = false;
  world.scene.add(group);

  const obstacleBoxes: ObstacleBox[] = [];
  for (let index = 0; index < MAX_OBSTACLE_BOXES; index += 1) {
    const box = createBoxOutline(world, group, materials.angry);
    setBoxOutlineVisible(box, false);
    obstacleBoxes.push(box);
  }

  const padBoxes: ObstacleBox[] = [];
  for (let index = 0; index < MAX_PAD_BOXES; index += 1) {
    const box = createBoxOutline(world, group, materials.skyscraperGlassLit);
    setBoxOutlineVisible(box, false);
    padBoxes.push(box);
  }

  const pathSegments: THREE.Mesh[] = [];
  for (let index = 0; index < MAX_PATH_SEGMENTS; index += 1) {
    const segment = addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: materials.skyscraperGlass,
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
  rings.push(workerMarker);

  return { group, obstacleBoxes, pathSegments, pathMarkers, padBoxes, rings };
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
    state.skyscraperLevel,
    state.buildings,
  );
  overlay.obstacleBoxes.forEach((box, index) => {
    const obstacle = obstacles[index];
    setBoxOutlineVisible(box, obstacle !== undefined);
    if (obstacle) {
      setBoxOutline(box, obstacle);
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
  for (const id of AUTOMATION_ORDER) {
    if (!state.automation[id]) {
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
  for (const weasel of state.weasels) {
    markers.set({ x: weasel.x, z: weasel.z }, 0.14);
    const coop = state.coops[weasel.targetCoop];
    if (coop) {
      markers.set(getCoopFrontPoint(coop), 0.2);
    }
  }
}

function drawRings(overlay: DebugOverlay, state: GameState): void {
  const workerMarker = overlay.rings[0];
  if (!workerMarker) {
    return;
  }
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
