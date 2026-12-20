import {
  isWholeTileRect,
  TILE_SIZE,
  tileCenter,
  tileCenterX,
  tileCenterZ,
  tileRectCenter,
  tileRectSize,
  tileRectToWorld,
  worldToTile,
} from './grid';

describe('tile grid helpers', () => {
  it('uses 1 world unit per tile and centers tiles at +0.5', () => {
    expect(TILE_SIZE).toBe(1);
    expect(tileCenterX(0)).toBe(0.5);
    expect(tileCenterZ(-2)).toBe(-1.5);
    expect(tileCenter(3, 4)).toEqual({ x: 3.5, z: 4.5 });
  });

  it('converts tile rects to world bounds and sizes', () => {
    const rect = { tx: -2, tz: 1, tw: 5, td: 3 };
    expect(tileRectToWorld(rect)).toEqual({
      minX: -2,
      maxX: 3,
      minZ: 1,
      maxZ: 4,
    });
    expect(tileRectCenter(rect)).toEqual({ x: 0.5, z: 2.5 });
    expect(tileRectSize(rect)).toEqual({ width: 5, depth: 3 });
  });

  it('maps world coordinates to their containing tile', () => {
    expect(worldToTile({ x: 0.5, z: 0.5 })).toEqual({ tx: 0, tz: 0 });
    expect(worldToTile({ x: -0.01, z: -1.2 })).toEqual({ tx: -1, tz: -2 });
    expect(worldToTile({ x: 11.99, z: 5.99 })).toEqual({ tx: 11, tz: 5 });
  });

  it('validates whole-tile rectangles', () => {
    expect(isWholeTileRect({ tx: 1, tz: 2, tw: 4, td: 3 })).toBe(true);
    expect(isWholeTileRect({ tx: 1.5, tz: 2, tw: 4, td: 3 })).toBe(false);
    expect(isWholeTileRect({ tx: 1, tz: 2, tw: 0, td: 3 })).toBe(false);
  });
});
