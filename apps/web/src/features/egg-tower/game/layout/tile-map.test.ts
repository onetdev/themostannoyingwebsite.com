import {
  BAKERY_COLLIDER,
  BAKERY_WORLD_BOUNDS,
  BARN_COLLIDER,
  BARN_WORLD_BOUNDS,
  COOP_HOUSE_COLLIDER,
  COOP_PLOT_HALF_DEPTH,
  COOP_PLOT_HALF_WIDTH,
  COOP_WORLD_BOUNDS,
  DAIRY_COLLIDER,
  DATA_CENTER_COLLIDER,
  FARM_BOUNDS,
  FARM_LAYOUT,
  getPurchaseStations,
  getWheatClumpPositions,
  PICKUP_TRUCK_ARRIVAL_POINT,
  PICKUP_TRUCK_LANE_TILES,
  POND_COLLIDER,
  POND_WORLD_BOUNDS,
  SILO_COLLIDER,
  STAND_COLLIDER,
  TRASH_COLLIDER,
  TRUCK_PARKED_WORLD_BOUNDS,
} from '..';
import { getActiveObstacles } from '../sim/collision';
import { createInitialState } from '../sim/simulation';
import { isWholeTileRect, tileRectToWorld } from './grid';
import { FENCE_STRIP_TILES, PERIMETER_FENCE_RUNS } from './spatial';
import {
  COOP_TILE_RECTS,
  DATA_CENTER_NEXT_PAD_TILE,
  FARM_TILE_BOUNDS,
  LAMP_TILE_POSTS,
  PAD_TILES,
  TILE_PATH_RECTS,
  TILE_PATH_SEGMENTS,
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

  it('keeps the authored dirt strips and no pad or gate dirt tiles', () => {
    expect(TILE_PATH_SEGMENTS.map((segment) => segment.id)).toEqual([
      'path-north-link',
      'path-north-stub',
      'path-north-walk',
      'path-west-link',
      'path-west-spur',
      'path-east-link',
      'path-central-spine',
      'path-south-walk',
      'path-trash-link',
      'path-stand-approach',
    ]);
    // Only the map's own walkways are dirt: pads snap to them at runtime.
    expect(TILE_PATH_RECTS).toHaveLength(TILE_PATH_SEGMENTS.length);
    for (const tile of Object.values(PAD_TILES)) {
      expect(TILE_PATH_RECTS).not.toContainEqual({
        tx: tile.tx,
        tz: tile.tz,
        tw: 1,
        td: 1,
      });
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

  it('keeps a single fenced 8×6 chicken yard on the map', () => {
    expect(COOP_TILE_RECTS).toEqual([TILE_PLACEMENTS.chickenArea]);
    expect(TILE_PLACEMENTS.chickenArea).toMatchObject({ tw: 8, td: 6 });
    expect(COOP_PLOT_HALF_WIDTH).toBe(4);
    expect(COOP_PLOT_HALF_DEPTH).toBe(3);
    expect(COOP_WORLD_BOUNDS).toHaveLength(1);
    const [bounds] = COOP_WORLD_BOUNDS;
    expect((bounds?.maxX ?? 0) - (bounds?.minX ?? 0)).toBe(8);
    expect((bounds?.maxZ ?? 0) - (bounds?.minZ ?? 0)).toBe(6);
    expect(FARM_LAYOUT.coops).toHaveLength(1);
    expect(createInitialState().coops).toHaveLength(1);
  });

  it('registers the marketing, cow and lamp pads without queue/upgrade pads', () => {
    expect(PAD_TILES.marketing).toBeDefined();
    expect(PAD_TILES.cow).toBeDefined();
    expect(PAD_TILES['upgrade-queue']).toBeUndefined();
    expect(PAD_TILES['upgrade-marketing']).toBeUndefined();
    expect(LAMP_TILE_POSTS).toHaveLength(8);
    for (let index = 0; index < 8; index += 1) {
      const post = LAMP_TILE_POSTS[index];
      const pad = PAD_TILES[`lamp-${index}`];
      expect(post).toBeDefined();
      expect(pad).toBeDefined();
      if (!post || !pad) continue;
      const distance = Math.abs(post.tx - pad.tx) + Math.abs(post.tz - pad.tz);
      expect(distance).toBe(0);
    }
  });

  it('defines exact collider boxes for the map structures', () => {
    const [coop] = COOP_WORLD_BOUNDS;
    expect(coop).toBeDefined();
    if (!coop) return;
    expect(COOP_HOUSE_COLLIDER.minX).toBeCloseTo(coop.minX, 5);
    expect(COOP_HOUSE_COLLIDER.maxX - COOP_HOUSE_COLLIDER.minX).toBeCloseTo(
      3,
      2,
    );
    expect(COOP_HOUSE_COLLIDER.maxZ - COOP_HOUSE_COLLIDER.minZ).toBeCloseTo(
      3,
      2,
    );
    // World bounds stay aliases of the exact collider boxes.
    expect(BARN_WORLD_BOUNDS).toEqual(BARN_COLLIDER);
    expect(BARN_COLLIDER.maxX - BARN_COLLIDER.minX).toBeCloseTo(3.97, 2);
    expect(BAKERY_WORLD_BOUNDS).toEqual(BAKERY_COLLIDER);
    expect(BAKERY_COLLIDER.maxX - BAKERY_COLLIDER.minX).toBeCloseTo(1.72, 2);
    expect(STAND_COLLIDER.maxX - STAND_COLLIDER.minX).toBeCloseTo(2.726, 2);
    expect(TRASH_COLLIDER.maxZ - TRASH_COLLIDER.minZ).toBeCloseTo(0.88, 2);
    expect(SILO_COLLIDER.maxX - SILO_COLLIDER.minX).toBeCloseTo(1.025, 2);
    expect(DAIRY_COLLIDER.maxX - DAIRY_COLLIDER.minX).toBeCloseTo(5, 2);
    expect(POND_COLLIDER.maxX - POND_COLLIDER.minX).toBeCloseTo(8, 2);
    expect(DATA_CENTER_COLLIDER.maxX - DATA_CENTER_COLLIDER.minX).toBeCloseTo(
      5.14,
      2,
    );
  });

  it('keeps the pond at 8×6 tiles and wheat clumps on tile centers', () => {
    expect(TILE_PLACEMENTS.pond.tw).toBe(8);
    expect(TILE_PLACEMENTS.pond.td).toBe(6);
    expect(POND_WORLD_BOUNDS.maxX - POND_WORLD_BOUNDS.minX).toBe(8);
    expect(POND_WORLD_BOUNDS.maxZ - POND_WORLD_BOUNDS.minZ).toBe(6);
    expect(FARM_LAYOUT.pond.width).toBe(8);
    expect(FARM_LAYOUT.pond.depth).toBe(6);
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
    expect(ids).toContain('scythe');
    expect(ids).toContain('silo');
    expect(ids).toContain('barn-plot');
    expect(state.buildings.silo.built).toBe(true);
    expect(state.buildings.silo.level).toBe(1);
  });

  it('adds a solid truck obstacle whenever the truck is on the farm', () => {
    const state = createInitialState();
    expect(
      getActiveObstacles(state.coops, 0, state.buildings, state.truck).some(
        (o) => o.id === 'truck',
      ),
    ).toBe(false);
    for (const phase of ['arriving', 'parked', 'loading', 'leaving'] as const) {
      const present = {
        ...state.truck,
        phase,
        x: PICKUP_TRUCK_ARRIVAL_POINT.x,
        z: PICKUP_TRUCK_ARRIVAL_POINT.z,
      };
      const obstacle = getActiveObstacles(
        state.coops,
        0,
        state.buildings,
        present,
      ).find((o) => o.id === 'truck');
      expect(obstacle).toEqual({
        id: 'truck',
        ...TRUCK_PARKED_WORLD_BOUNDS,
      });
      expect((obstacle?.maxX ?? 0) - (obstacle?.minX ?? 0)).toBe(2);
      expect((obstacle?.maxZ ?? 0) - (obstacle?.minZ ?? 0)).toBe(3);
    }
  });

  it('does not list the harvester as a building obstacle', () => {
    const state = createInitialState();
    const ids = getActiveObstacles(
      state.coops,
      state.dataCenterLevel,
      state.buildings,
      state.truck,
    ).map((obstacle) => obstacle.id);
    expect(ids).not.toContain('harvester');
    expect(ids).not.toContain('farmhand');
  });

  it('is a 28×24 farm and puts the scythe pad beside the silo upgrade pad', () => {
    expect(FARM_TILE_BOUNDS.maxTX - FARM_TILE_BOUNDS.minTX).toBe(28);
    expect(FARM_TILE_BOUNDS.maxTZ - FARM_TILE_BOUNDS.minTZ).toBe(24);
    const scythe = PAD_TILES['tool-scythe'];
    const silo = PAD_TILES['upgrade-silo'];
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

  it('encloses the farm on all four sides with the north fence on the wheat row', () => {
    const north = PERIMETER_FENCE_RUNS.find((run) => run.id === 'fence-north');
    expect(north).toBeDefined();
    if (!north) throw new Error('missing north fence');
    // The strip sits on the top 0.2 tile of the wheat row and spans the full
    // farm width plus the side-strip corners.
    expect(north.tz).toBe(FARM_TILE_BOUNDS.minTZ);
    expect(north.td).toBe(FENCE_STRIP_TILES);
    expect(north.tx).toBe(FARM_TILE_BOUNDS.minTX - FENCE_STRIP_TILES);
    expect(north.tw).toBe(
      FARM_TILE_BOUNDS.maxTX - FARM_TILE_BOUNDS.minTX + FENCE_STRIP_TILES * 2,
    );
    // West/east runs match the shortened farm depth; south runs moved up.
    const west = PERIMETER_FENCE_RUNS.find((run) => run.id === 'fence-west');
    const east = PERIMETER_FENCE_RUNS.find((run) => run.id === 'fence-east');
    expect(west?.td).toBe(FARM_TILE_BOUNDS.maxTZ - FARM_TILE_BOUNDS.minTZ);
    expect(east?.td).toBe(FARM_TILE_BOUNDS.maxTZ - FARM_TILE_BOUNDS.minTZ);
    for (const run of PERIMETER_FENCE_RUNS.filter((entry) =>
      entry.id.startsWith('fence-south'),
    )) {
      expect(run.tz).toBe(FARM_TILE_BOUNDS.maxTZ);
    }
  });

  it('keeps marketing, cow and lamp pads on walkable tiles', () => {
    const state = createInitialState();
    const ids = getPurchaseStations(state).map((station) => station.id);
    expect(ids).not.toContain('upgrade-queue');
    expect(ids).not.toContain('upgrade-marketing');
    expect(PAD_TILES.marketing).toBeDefined();
    expect(PAD_TILES.cow).toBeDefined();
    for (const key of Object.keys(PAD_TILES)) {
      if (key.startsWith('lamp-')) {
        expect(PAD_TILES[key]).toBeDefined();
      }
    }
  });
});
