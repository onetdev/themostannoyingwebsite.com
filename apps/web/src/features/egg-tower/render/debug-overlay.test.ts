/**
 * @jest-environment jsdom
 */
import type * as THREE from 'three';
import {
  createInitialState,
  FARM_BOUNDS,
  getActiveObstacles,
  getPurchaseStations,
  TILE_SIZE,
} from '../game';
import { buyStation } from '../game/test-helpers';
import { createFarmWorld, GROUND_DEPTH, GROUND_WIDTH } from './core/world';
import { createDebugOverlay, syncDebugOverlay } from './debug-overlay';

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

describe('debug overlay tile grid', () => {
  it('spans the farm bounds one repeat per 1×1 tile and toggles with the overlay', () => {
    const world = createFarmWorld(null);
    const overlay = createDebugOverlay(world);
    const state = createInitialState();
    const width = FARM_BOUNDS.maxX - FARM_BOUNDS.minX;
    const depth = FARM_BOUNDS.maxZ - FARM_BOUNDS.minZ;

    expect(overlay.grid.visible).toBe(true);
    expect(overlay.grid.position.x).toBeCloseTo(
      (FARM_BOUNDS.minX + FARM_BOUNDS.maxX) / 2,
    );
    expect(overlay.grid.position.z).toBeCloseTo(
      (FARM_BOUNDS.minZ + FARM_BOUNDS.maxZ) / 2,
    );
    expect(overlay.grid.scale.x).toBeCloseTo(width / GROUND_WIDTH);
    expect(overlay.grid.scale.y).toBeCloseTo(depth / GROUND_DEPTH);
    const material = overlay.grid.material as THREE.MeshBasicMaterial;
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(material.map?.repeat.x).toBeCloseTo(width / TILE_SIZE);
    expect(material.map?.repeat.y).toBeCloseTo(depth / TILE_SIZE);

    syncDebugOverlay(overlay, state);
    expect(overlay.group.visible).toBe(false);

    state.cheats.debugPaths = true;
    syncDebugOverlay(overlay, state);
    expect(overlay.group.visible).toBe(true);
    expect(overlay.grid.visible).toBe(true);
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
