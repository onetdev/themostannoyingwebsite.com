import * as THREE from 'three';
import { simulationConfig } from '#/config';
import { FARM_BOUNDS } from '#/game/layout/positions';
import { buildSurfaceMap } from '#/game/world/surface-map';
import { addMesh } from '#/render/core/mesh';
import type { FarmWorld } from '#/render/core/world';
import {
  createGrid,
  createGridLabels,
  createGridLabelTexture,
  getDebugGridTileBounds,
} from './overlay-grid';
import {
  createBoxOutline,
  createObstacleHatch,
  setBoxOutline,
  setBoxOutlineVisible,
} from './overlay-primitives';
import {
  type DebugOverlay,
  HATCH_Y,
  LINE_HEIGHT,
  LINE_THICKNESS,
  LINE_Y,
  MAX_OBSTACLE_BOXES,
  MAX_PAD_BOXES,
  MAX_PATH_MARKERS,
  MAX_PATH_SEGMENTS,
  type ObstacleBox,
  type ObstacleHatch,
} from './overlay-types';
import { createRedpillNavLayer } from './redpill-nav';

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
      const map = world.surfaceMap ?? buildSurfaceMap(world.islandSeed);
      material.map = createGridLabelTexture(getDebugGridTileBounds(map));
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
    scale: [
      simulationConfig.worker.radius * 2,
      LINE_HEIGHT,
      simulationConfig.worker.radius * 2,
    ],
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
