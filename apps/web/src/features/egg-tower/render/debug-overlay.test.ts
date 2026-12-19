import { getActiveObstacles, getPurchaseStations } from '../game';
import { createInitialState } from '../game/create-state';

describe('debug overlay data sources', () => {
  it('lists the blocking footprints for the walkable area', () => {
    const state = createInitialState();
    const obstacles = getActiveObstacles(state.coops, 0);
    const ids = obstacles.map((obstacle) => obstacle.id);
    expect(ids.some((id) => id.startsWith('coop-'))).toBe(true);
    expect(ids).toContain('kitchen');
    expect(ids).toContain('stand');
    expect(ids).toContain('pond');
    expect(ids).not.toContain('skyscraper');
    expect(
      getActiveObstacles(state.coops, 1).some((o) => o.id === 'skyscraper'),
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
