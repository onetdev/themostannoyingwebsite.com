import type * as THREE from 'three';
import { renderConfig, simulationConfig } from '#/config';
import {
  type GameState,
  getActiveObstacles,
  getPurchaseStations,
  isEmployeeActive,
  type Vec2,
} from '#/game';
import {
  getCoopFrontPoint,
  getDairyGatePoint,
  getTrashPoint,
  STATION_POINTS,
} from '#/game/layout/positions';
import { AUTOMATION_ORDER, type AutomationId } from '#/game/progression';
import {
  setBoxOutline,
  setBoxOutlineVisible,
  setObstacleHatch,
} from './overlay-primitives';
import {
  type DebugOverlay,
  HATCH_Y,
  LINE_HEIGHT,
  LINE_THICKNESS,
  LINE_Y,
} from './overlay-types';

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
  if (state.ufo) {
    markers.set({ x: state.ufo.x, z: state.ufo.z }, 0.18);
  }
}

function drawRings(overlay: DebugOverlay, state: GameState): void {
  const { workerMarker } = overlay;
  workerMarker.visible = true;
  workerMarker.position.set(state.worker.x, LINE_Y + 0.02, state.worker.z);
  workerMarker.scale.set(
    simulationConfig.worker.radius * 2,
    LINE_HEIGHT,
    simulationConfig.worker.radius * 2,
  );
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
    width / renderConfig.world.groundWidth,
    depth / renderConfig.world.groundDepth,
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
