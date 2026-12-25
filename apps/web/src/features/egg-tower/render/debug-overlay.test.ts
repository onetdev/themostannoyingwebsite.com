/**
 * @jest-environment jsdom
 */
import type * as THREE from 'three';
import {
  createInitialState,
  FARM_MAP_TILE_EXTENTS,
  FARM_TILE_BOUNDS,
  getActiveObstacles,
  getPurchaseStations,
  TILE_SIZE,
} from '../game';
import { buyStation } from '../game/test-helpers';
import { createFarmWorld, GROUND_DEPTH, GROUND_WIDTH } from './core/world';
import {
  createDebugOverlay,
  DEBUG_GRID_TILE_BOUNDS,
  getGridCellLabels,
  syncDebugOverlay,
  syncShadowDebugFootprint,
} from './debug-overlay';

describe('debug overlay data sources', () => {
  it('lists the blocking footprints for the walkable area', () => {
    const state = createInitialState();
    expect(state.coops[0]?.unlocked).toBe(false);
    const withArea = buyStation(state, 'chicken-area');
    const obstacles = getActiveObstacles(withArea.coops, 0, withArea.buildings);
    const ids = obstacles.map((obstacle) => obstacle.id);
    expect(ids.some((id) => id.startsWith('coop-'))).toBe(true);
    // The barn plot does not block until the barn is actually built.
    expect(ids).not.toContain('kitchen');
    expect(ids).toContain('stand');
    expect(ids).toContain('pond');
    expect(ids).not.toContain('data-center');
    const built = getActiveObstacles(state.coops, 0, {
      ...state.buildings,
      barnBuilt: true,
    });
    expect(built.map((o) => o.id)).toContain('kitchen');
    expect(
      getActiveObstacles(state.coops, 1, state.buildings).some(
        (o) => o.id === 'data-center',
      ),
    ).toBe(true);
  });

  it('exposes active purchase pads for the overlay', () => {
    const state = buyStation(createInitialState(), 'chicken-area');
    const stations = getPurchaseStations(state);
    const ids = stations.map((station) => station.id);
    // The coop branch now sells egg-storage tiers, the coop upgrade and the
    // add-hen pad instead of the retired quota/storage coop pads.
    expect(ids).toContain('egg-storage-1');
    expect(ids).toContain('upgrade-coop');
    expect(ids).toContain('add-hen');
    expect(ids).not.toContain('egg-storage-2');
    expect(stations.some((station) => station.kind === 'egg-storage')).toBe(
      true,
    );
    expect(ids.some((id) => /coop-\d+-(quota|storage)/.test(id))).toBe(false);
  });

  it('draws an outline box for every unlocked purchase station', () => {
    const world = createFarmWorld(null);
    const overlay = createDebugOverlay(world);
    const state = buyStation(createInitialState(), 'chicken-area');
    state.cheats.debugPaths = true;
    state.buildings.wellBuilt = true;
    state.buildings.pierBuilt = true;

    syncDebugOverlay(overlay, state);

    const unlocked = getPurchaseStations(state).filter(
      (station) => !station.locked,
    );
    const visibleBoxes = overlay.padBoxes.filter((box) =>
      box.meshes.every((mesh) => mesh.visible),
    );
    expect(visibleBoxes).toHaveLength(unlocked.length);
    // Boxes are centred on their station, including the wide pier deck.
    unlocked.forEach((station, index) => {
      const north = visibleBoxes[index]?.meshes[0];
      expect(north?.position.x).toBeCloseTo(station.x);
      expect(north?.position.z).toBeCloseTo(
        station.z - (station.depth ?? station.radius * 2) / 2,
      );
    });
    world.dispose();
  });
});

function getDebugGridWorldRect() {
  return {
    minX: DEBUG_GRID_TILE_BOUNDS.minTX * TILE_SIZE,
    maxX: DEBUG_GRID_TILE_BOUNDS.maxTX * TILE_SIZE,
    minZ: DEBUG_GRID_TILE_BOUNDS.minTZ * TILE_SIZE,
    maxZ: DEBUG_GRID_TILE_BOUNDS.maxTZ * TILE_SIZE,
  };
}

describe('debug overlay tile grid', () => {
  it('spans the full map extents one repeat per 1×1 tile and toggles with the overlay', () => {
    const world = createFarmWorld(null);
    const overlay = createDebugOverlay(world);
    const state = createInitialState();
    const { minX, maxX, minZ, maxZ } = getDebugGridWorldRect();
    const width = maxX - minX;
    const depth = maxZ - minZ;

    expect(overlay.grid.visible).toBe(true);
    expect(overlay.grid.position.x).toBeCloseTo((minX + maxX) / 2);
    expect(overlay.grid.position.z).toBeCloseTo((minZ + maxZ) / 2);
    expect(overlay.grid.scale.x).toBeCloseTo(width / GROUND_WIDTH);
    expect(overlay.grid.scale.y).toBeCloseTo(depth / GROUND_DEPTH);
    const material = overlay.grid.material as THREE.MeshBasicMaterial;
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(material.map?.repeat.x).toBeCloseTo(width / TILE_SIZE);
    expect(material.map?.repeat.y).toBeCloseTo(depth / TILE_SIZE);
    // The grid extends beyond the playable farm on all map sides.
    expect(DEBUG_GRID_TILE_BOUNDS.minTX).toBeLessThan(
      FARM_MAP_TILE_EXTENTS.minTX,
    );
    expect(DEBUG_GRID_TILE_BOUNDS.maxTX).toBeGreaterThan(
      FARM_TILE_BOUNDS.maxTX,
    );
    expect(DEBUG_GRID_TILE_BOUNDS.maxTZ).toBeGreaterThan(
      FARM_TILE_BOUNDS.maxTZ,
    );

    syncDebugOverlay(overlay, state);
    expect(overlay.group.visible).toBe(false);

    state.cheats.debugPaths = true;
    syncDebugOverlay(overlay, state);
    expect(overlay.group.visible).toBe(true);
    expect(overlay.grid.visible).toBe(true);
    world.dispose();
  });

  it('labels every grid cell across and outside the farm bounds', () => {
    const labels = getGridCellLabels();
    const cols = DEBUG_GRID_TILE_BOUNDS.maxTX - DEBUG_GRID_TILE_BOUNDS.minTX;
    const rows = DEBUG_GRID_TILE_BOUNDS.maxTZ - DEBUG_GRID_TILE_BOUNDS.minTZ;
    expect(labels).toHaveLength(cols * rows);
    expect(labels[0]).toMatchObject({
      tx: DEBUG_GRID_TILE_BOUNDS.minTX,
      tz: DEBUG_GRID_TILE_BOUNDS.minTZ,
      text: `(${DEBUG_GRID_TILE_BOUNDS.minTX}, ${DEBUG_GRID_TILE_BOUNDS.minTZ})`,
      col: 0,
      row: 0,
      x: DEBUG_GRID_TILE_BOUNDS.minTX + 0.5,
      z: DEBUG_GRID_TILE_BOUNDS.minTZ + 0.5,
    });
    expect(labels[labels.length - 1]).toMatchObject({
      tx: DEBUG_GRID_TILE_BOUNDS.maxTX - 1,
      tz: DEBUG_GRID_TILE_BOUNDS.maxTZ - 1,
      text: `(${DEBUG_GRID_TILE_BOUNDS.maxTX - 1}, ${DEBUG_GRID_TILE_BOUNDS.maxTZ - 1})`,
      col: cols - 1,
      row: rows - 1,
      x: DEBUG_GRID_TILE_BOUNDS.maxTX - 0.5,
      z: DEBUG_GRID_TILE_BOUNDS.maxTZ - 0.5,
    });
    // Customer road cells outside the farm are labelled too.
    expect(
      labels.find(
        (label) => label.tx === 0 && label.tz === FARM_TILE_BOUNDS.maxTZ + 1,
      )?.text,
    ).toBe(`(0, ${FARM_TILE_BOUNDS.maxTZ + 1})`);
    expect(
      labels.find(
        (label) =>
          label.tx === DEBUG_GRID_TILE_BOUNDS.minTX &&
          label.tz === DEBUG_GRID_TILE_BOUNDS.minTZ,
      ),
    ).toBeDefined();
    for (const label of labels) {
      expect(label.text).toBe(`(${label.tx}, ${label.tz})`);
      expect(label.x).toBeCloseTo(label.tx + 0.5);
      expect(label.z).toBeCloseTo(label.tz + 0.5);
    }
  });

  it('builds coordinate labels lazily once over the full map bounds', () => {
    const world = createFarmWorld(null);
    const overlay = createDebugOverlay(world);
    const state = createInitialState();
    const { minX, maxX, minZ, maxZ } = getDebugGridWorldRect();
    const width = maxX - minX;
    const depth = maxZ - minZ;
    const material = overlay.gridLabels.material as THREE.MeshBasicMaterial;

    expect(material.map).toBeNull();
    expect(overlay.gridLabels.visible).toBe(false);

    syncDebugOverlay(overlay, state);
    expect(material.map).toBeNull();

    state.cheats.debugPaths = true;
    syncDebugOverlay(overlay, state);

    const texture = material.map;
    expect(texture).toBeDefined();
    expect(texture?.repeat.x).toBe(1);
    expect(texture?.repeat.y).toBe(1);
    expect(material.transparent).toBe(true);
    expect(material.opacity).toBe(0.75);
    expect(material.depthWrite).toBe(false);
    expect(overlay.gridLabels.visible).toBe(true);
    expect(overlay.gridLabels.position.x).toBeCloseTo((minX + maxX) / 2);
    expect(overlay.gridLabels.position.z).toBeCloseTo((minZ + maxZ) / 2);
    expect(overlay.gridLabels.scale.x).toBeCloseTo(width / GROUND_WIDTH);
    expect(overlay.gridLabels.scale.y).toBeCloseTo(depth / GROUND_DEPTH);

    overlay.gridLabels.visible = false;
    syncDebugOverlay(overlay, state);
    expect(overlay.gridLabels.visible).toBe(true);
    expect(material.map).toBe(texture);
    world.dispose();
  });
});

describe('debug overlay worker marker', () => {
  it('moves only the worker marker and leaves the farm bounds edges in place', () => {
    const world = createFarmWorld(null);
    const overlay = createDebugOverlay(world);
    const state = createInitialState();
    state.cheats.debugPaths = true;
    state.worker.x = 3.5;
    state.worker.z = -2.25;

    syncDebugOverlay(overlay, state);

    expect(overlay.workerMarker.visible).toBe(true);
    expect(overlay.workerMarker.position.x).toBeCloseTo(3.5);
    expect(overlay.workerMarker.position.z).toBeCloseTo(-2.25);
    // The four bounds edges keep their original positions; none is dragged to
    // the worker.
    expect(overlay.rings).toHaveLength(4);
    const ringPositions = overlay.rings.map((ring) => [
      ring.position.x,
      ring.position.z,
    ]);
    expect(ringPositions).not.toContainEqual([3.5, -2.25]);
    expect(overlay.rings.every((ring) => ring.visible)).toBe(true);
    world.dispose();
  });
});

describe('debug overlay camera clamp and shadow footprint', () => {
  it('shows the clamp box only while the overlay is on', () => {
    const world = createFarmWorld(null);
    const overlay = createDebugOverlay(world);
    const state = createInitialState();

    syncDebugOverlay(overlay, state);
    expect(overlay.cameraClampBox.meshes.every((m) => !m.visible)).toBe(true);

    state.cheats.debugPaths = true;
    syncDebugOverlay(overlay, state);
    expect(overlay.cameraClampBox.meshes.every((m) => m.visible)).toBe(true);

    // The box traces the walkable farm bounds (the fence line).
    const xs = overlay.cameraClampBox.meshes.map((m) => m.position.x);
    expect(Math.min(...xs)).toBeCloseTo(FARM_TILE_BOUNDS.minTX * TILE_SIZE);

    state.cheats.debugPaths = false;
    syncDebugOverlay(overlay, state);
    expect(overlay.cameraClampBox.meshes.every((m) => !m.visible)).toBe(true);
    world.dispose();
  });

  it('positions the shadow footprint on the fitted rect and hides it on null', () => {
    const world = createFarmWorld(null);
    const overlay = createDebugOverlay(world);
    const state = createInitialState();
    state.cheats.debugPaths = true;
    syncDebugOverlay(overlay, state);

    syncShadowDebugFootprint(overlay, {
      minX: -10,
      maxX: 10,
      minZ: -4,
      maxZ: 12,
    });
    expect(overlay.shadowFootprint.visible).toBe(true);
    expect(overlay.shadowFootprint.position.x).toBeCloseTo(0);
    expect(overlay.shadowFootprint.position.z).toBeCloseTo(4);
    expect(overlay.shadowFootprint.scale.x).toBeCloseTo(20 / GROUND_WIDTH);
    expect(overlay.shadowFootprint.scale.y).toBeCloseTo(16 / GROUND_DEPTH);

    syncShadowDebugFootprint(overlay, null);
    expect(overlay.shadowFootprint.visible).toBe(false);
    world.dispose();
  });

  it('draws the player active path when the worker has a click-path', () => {
    const world = createFarmWorld(null);
    const overlay = createDebugOverlay(world);
    const state = createInitialState();
    state.cheats.debugPaths = true;
    state.worker.path = [
      { x: 1.5, z: 2.5 },
      { x: 2.5, z: 3.5 },
    ];
    syncDebugOverlay(overlay, state);
    const visibleSegments = overlay.pathSegments.filter((m) => m.visible);
    const visibleMarkers = overlay.pathMarkers.filter((m) => m.visible);
    expect(visibleSegments.length).toBeGreaterThanOrEqual(2);
    expect(visibleMarkers.length).toBeGreaterThanOrEqual(2);
    world.dispose();
  });

  it('hides the shadow footprint while the overlay is off', () => {
    const world = createFarmWorld(null);
    const overlay = createDebugOverlay(world);
    syncDebugOverlay(overlay, createInitialState());
    syncShadowDebugFootprint(overlay, {
      minX: -1,
      maxX: 1,
      minZ: -1,
      maxZ: 1,
    });
    expect(overlay.shadowFootprint.visible).toBe(false);
    world.dispose();
  });
});
