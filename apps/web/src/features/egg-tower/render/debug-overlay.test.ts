/**
 * @jest-environment jsdom
 */
import { getActiveObstacles, getPurchaseStations } from '../game';
import { createInitialState } from '../game/sim/create-state';
import { createFarmWorld } from './core/world';
import { createDebugOverlay, syncDebugOverlay } from './debug-overlay';

describe('debug overlay data sources', () => {
  it('lists the blocking footprints for the walkable area', () => {
    const state = createInitialState();
    const obstacles = getActiveObstacles(state.coops, 0, state.buildings);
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
    const state = createInitialState();
    const stations = getPurchaseStations(state);
    expect(stations.some((station) => station.kind === 'coop-quota')).toBe(
      true,
    );
    expect(stations.some((station) => station.kind === 'coop-storage')).toBe(
      true,
    );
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
