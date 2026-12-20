import { getActiveObstacles, getPurchaseStations } from '../game';
import { createInitialState } from '../game/sim/create-state';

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
