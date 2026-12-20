import type { Vec2 } from './types';

/**
 * Minecraft-style square tile grid shared by the farm map, collision,
 * pathfinding and rendering. One tile is exactly one world unit.
 *
 * Tile `(tx, tz)` covers `[tx, tx + 1) × [tz, tz + 1)` in world space and its
 * center is `(tx + 0.5, tz + 0.5)`. `+X` is east and `+Z` is south.
 */
export const TILE_SIZE = 1 as const;

export interface TileRect {
  tx: number;
  tz: number;
  tw: number;
  td: number;
}

export interface TilePoint {
  tx: number;
  tz: number;
}

export interface TileWorldRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function tileCenterX(tx: number): number {
  return (tx + 0.5) * TILE_SIZE;
}

export function tileCenterZ(tz: number): number {
  return (tz + 0.5) * TILE_SIZE;
}

export function tileCenter(tx: number, tz: number): Vec2 {
  return { x: tileCenterX(tx), z: tileCenterZ(tz) };
}

export function tileRectCenter(rect: TileRect): Vec2 {
  return {
    x: rect.tx * TILE_SIZE + (rect.tw * TILE_SIZE) / 2,
    z: rect.tz * TILE_SIZE + (rect.td * TILE_SIZE) / 2,
  };
}

export function tileRectSize(rect: TileRect): { width: number; depth: number } {
  return { width: rect.tw * TILE_SIZE, depth: rect.td * TILE_SIZE };
}

export function tileRectToWorld(rect: TileRect): TileWorldRect {
  return {
    minX: rect.tx * TILE_SIZE,
    maxX: (rect.tx + rect.tw) * TILE_SIZE,
    minZ: rect.tz * TILE_SIZE,
    maxZ: (rect.tz + rect.td) * TILE_SIZE,
  };
}

export function worldToTile(point: Vec2): TilePoint {
  return {
    tx: Math.floor(point.x / TILE_SIZE),
    tz: Math.floor(point.z / TILE_SIZE),
  };
}

export function worldRectFromTiles(rect: TileRect): TileWorldRect {
  return tileRectToWorld(rect);
}

export function tileRectContainsPoint(rect: TileRect, point: Vec2): boolean {
  const world = tileRectToWorld(rect);
  return (
    point.x >= world.minX &&
    point.x < world.maxX &&
    point.z >= world.minZ &&
    point.z < world.maxZ
  );
}

export function isWholeTileRect(rect: TileRect): boolean {
  return (
    Number.isInteger(rect.tx) &&
    Number.isInteger(rect.tz) &&
    Number.isInteger(rect.tw) &&
    Number.isInteger(rect.td) &&
    rect.tw > 0 &&
    rect.td > 0
  );
}
