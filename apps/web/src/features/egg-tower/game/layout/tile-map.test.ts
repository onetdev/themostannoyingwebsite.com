import {
  FARM_BOUNDS,
  FARM_LAYOUT,
  getPurchaseStations,
  getWheatClumpPositions,
  PICKUP_TRUCK_ARRIVAL_POINT,
  PICKUP_TRUCK_LANE_TILES,
  POND_WORLD_BOUNDS,
  TRUCK_PARKED_WORLD_BOUNDS,
} from '..';
import { getActiveObstacles } from '../sim/collision';
import { createInitialState } from '../sim/simulation';
import { isWholeTileRect, tileRectToWorld } from './grid';
import {
  COOP_TILE_RECTS,
  DATA_CENTER_NEXT_PAD_TILE,
  FARM_TILE_BOUNDS,
  PAD_TILES,
  TILE_PATH_RECTS,
  TILE_PLACEMENTS,
} from './tile-map';

describe('tile map layout', () => {
  it('keeps every authored footprint, path and coop rect on whole tiles', () => {
    for (const [id, rect] of Object.entries(TILE_PLACEMENTS)) {
      expect({ id, whole: isWholeTileRect(rect) }).toEqual({
        id,
        whole: true,
      });
    }
    for (const rect of COOP_TILE_RECTS) {
      expect(isWholeTileRect(rect)).toBe(true);
    }
    for (const rect of TILE_PATH_RECTS) {
      expect(isWholeTileRect(rect)).toBe(true);
    }
  });

  it('fits every footprint inside the farm tile bounds', () => {
    const { minTX, minTZ, maxTX, maxTZ } = FARM_TILE_BOUNDS;
    for (const [id, rect] of Object.entries(TILE_PLACEMENTS)) {
      if (id === 'truckLane') {
        // The lane continues south through the gate to the road.
        expect(rect.tz + rect.td).toBeGreaterThanOrEqual(maxTZ);
        continue;
      }
      expect({
        id,
        inside: rect.tx >= minTX && rect.tx + rect.tw <= maxTX,
      }).toEqual({
        id,
        inside: true,
      });
      expect({
        id,
        insideZ: rect.tz >= minTZ && rect.tz + rect.td <= maxTZ,
      }).toEqual({
        id,
        insideZ: true,
      });
    }
    expect(FARM_BOUNDS).toEqual({
      minX: minTX,
      maxX: maxTX,
      minZ: minTZ,
      maxZ: maxTZ,
    });
  });

  it('keeps the pond at 5×3 tiles and corn clumps on tile centers', () => {
    expect(TILE_PLACEMENTS.pond.tw).toBe(5);
    expect(TILE_PLACEMENTS.pond.td).toBe(3);
    expect(POND_WORLD_BOUNDS.maxX - POND_WORLD_BOUNDS.minX).toBe(5);
    expect(POND_WORLD_BOUNDS.maxZ - POND_WORLD_BOUNDS.minZ).toBe(3);
    expect(FARM_LAYOUT.pond.width).toBe(5);
    expect(FARM_LAYOUT.pond.depth).toBe(3);
    for (const position of getWheatClumpPositions()) {
      expect(Number.isInteger(position.x - 0.5)).toBe(true);
      expect(Number.isInteger(position.z - 0.5)).toBe(true);
    }
  });

  it('keeps the truck lane 2 tiles wide and the parked footprint 2×3', () => {
    expect(PICKUP_TRUCK_LANE_TILES.tw).toBe(2);
    const parked = tileRectToWorld(TILE_PLACEMENTS.truckParked);
    expect(parked).toEqual(TRUCK_PARKED_WORLD_BOUNDS);
    expect(parked.maxX - parked.minX).toBe(2);
    expect(parked.maxZ - parked.minZ).toBe(3);
    expect(PICKUP_TRUCK_ARRIVAL_POINT.x).toBe((parked.minX + parked.maxX) / 2);
    expect(FARM_LAYOUT.gate.width).toBe(2);
  });

  it('offers the scythe pad before the barn and starts with a level-1 silo', () => {
    const state = createInitialState();
    const ids = getPurchaseStations(state).map((station) => station.id);
    expect(ids).toContain('tool-scythe');
    expect(ids).toContain('silo');
    expect(ids).toContain('barn-plot');
    expect(state.buildings.silo.built).toBe(true);
    expect(state.buildings.silo.level).toBe(1);
  });

  it('adds a solid truck obstacle only while the truck is present', () => {
    const state = createInitialState();
    expect(
      getActiveObstacles(state.coops, 0, state.buildings, state.truck).some(
        (o) => o.id === 'truck',
      ),
    ).toBe(false);
    const parked = {
      ...state.truck,
      phase: 'loading' as const,
      x: PICKUP_TRUCK_ARRIVAL_POINT.x,
      z: PICKUP_TRUCK_ARRIVAL_POINT.z,
    };
    const obstacle = getActiveObstacles(
      state.coops,
      0,
      state.buildings,
      parked,
    ).find((o) => o.id === 'truck');
    expect(obstacle).toEqual({
      id: 'truck',
      ...TRUCK_PARKED_WORLD_BOUNDS,
    });
  });

  it('is a 28×20 farm and puts the scythe pad beside the silo upgrade pad', () => {
    expect(FARM_TILE_BOUNDS.maxTX - FARM_TILE_BOUNDS.minTX).toBe(28);
    expect(FARM_TILE_BOUNDS.maxTZ - FARM_TILE_BOUNDS.minTZ).toBe(20);
    const scythe = PAD_TILES['tool-scythe'];
    const silo = PAD_TILES.silo;
    if (!scythe || !silo) throw new Error('expected scythe and silo pads');
    const distance =
      Math.abs(scythe.tx - silo.tx) + Math.abs(scythe.tz - silo.tz);
    expect(distance).toBe(1);
  });

  it('places the next data-center pad east of the lot', () => {
    const first = TILE_PLACEMENTS.datacenter;
    const next = DATA_CENTER_NEXT_PAD_TILE;
    expect(next.tx).toBeGreaterThanOrEqual(first.tx + first.tw);
    expect(next.tx).toBeLessThan(first.tx + first.tw + 2);
    expect(next.tz).toBeLessThan(first.tz + first.td);
  });

  it('keeps automation homes, the trash bin and pads on tile centers', () => {
    const state = createInitialState();
    for (const station of getPurchaseStations(state)) {
      if (station.kind === 'automation' || station.kind === 'silo') {
        expect(Number.isInteger(station.x - 0.5)).toBe(true);
        expect(Number.isInteger(station.z - 0.5)).toBe(true);
      }
    }
  });
});
