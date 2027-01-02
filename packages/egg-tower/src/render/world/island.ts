import * as THREE from 'three';
import { renderConfig } from '#/config';
import {
  buildSurfaceMap,
  generateIslandLayout,
  type IslandLayout,
  type SurfaceMap,
  type SurfaceType,
  surfaceAt,
} from '#/game';
import { type AtlasUV, sideUV, surfaceUV } from './atlas';
import { applyTerrainVertexAO } from './terrain-ao';

/**
 * Merged island terrain mesh: one BufferGeometry with a single atlas material.
 * Top faces use per-cell surface UVs; perimeter cells get vertical side walls
 * whose lip + cross-section tiles match the cell's own surface type (grass →
 * rooty soil, road → asphalt over gravel, etc.) down to `renderConfig.world.islandHeight`.
 *
 * Built once from the authored surface matrix and never touched per frame.
 */

export interface IslandBuildOptions {
  /** Surface map to build from; defaults to the default-seed authored map. */
  map?: SurfaceMap;
  /** Island seed used when `map` is omitted. */
  seed?: number;
  /** Seed layout for baked terrain AO; defaults to the map seed. */
  layout?: IslandLayout;
}

interface MeshBuilder {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
  vertexCount: number;
}

type Vec3Tuple = [number, number, number];

interface VertexInput {
  builder: MeshBuilder;
  position: Vec3Tuple;
  normal: Vec3Tuple;
  u: number;
  v: number;
}

function createBuilder(): MeshBuilder {
  return { positions: [], normals: [], uvs: [], indices: [], vertexCount: 0 };
}

function pushVertex({ builder, position, normal, u, v }: VertexInput): number {
  const index = builder.vertexCount;
  builder.positions.push(...position);
  builder.normals.push(...normal);
  builder.uvs.push(u, v);
  builder.vertexCount += 1;
  return index;
}

interface QuadInput {
  builder: MeshBuilder;
  corners: readonly [Vec3Tuple, Vec3Tuple, Vec3Tuple, Vec3Tuple];
  normal: Vec3Tuple;
  uv: AtlasUV;
}

function pushQuad({ builder, corners, normal, uv }: QuadInput): void {
  const [a, b, c, d] = corners;
  const i0 = pushVertex({ builder, position: a, normal, u: uv.u0, v: uv.v0 });
  const i1 = pushVertex({ builder, position: b, normal, u: uv.u1, v: uv.v0 });
  const i2 = pushVertex({ builder, position: c, normal, u: uv.u1, v: uv.v1 });
  const i3 = pushVertex({ builder, position: d, normal, u: uv.u0, v: uv.v1 });
  builder.indices.push(i0, i1, i2, i0, i2, i3);
}

/** Deterministic per-cell hash used to vary UV tiling (flips). */
function cellHash(tx: number, tz: number): number {
  let h = (tx * 374761393 + tz * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return Math.abs(h ^ (h >>> 16)) & 0xffff;
}

function flippedUV(uv: AtlasUV, hash: number): AtlasUV {
  const flipU = (hash & 1) === 1;
  const flipV = (hash & 2) === 2;
  return {
    u0: flipU ? uv.u1 : uv.u0,
    u1: flipU ? uv.u0 : uv.u1,
    v0: flipV ? uv.v1 : uv.v0,
    v1: flipV ? uv.v0 : uv.v1,
  };
}

interface TopFaceInput {
  builder: MeshBuilder;
  tx: number;
  tz: number;
  surface: SurfaceType;
  hash: number;
}

function addTopFace({ builder, tx, tz, surface, hash }: TopFaceInput): void {
  const x0 = tx;
  const x1 = tx + 1;
  const z0 = tz;
  const z1 = tz + 1;
  // Counter-clockwise when viewed from +Y: (x0,z1) -> (x1,z1) -> (x1,z0) -> (x0,z0).
  // UVs orient V towards -Z so textures read "north up" on the minimap.
  const uv = flippedUV(surfaceUV(surface), hash);
  const corners: [Vec3Tuple, Vec3Tuple, Vec3Tuple, Vec3Tuple] = [
    [x0, 0, z1],
    [x1, 0, z1],
    [x1, 0, z0],
    [x0, 0, z0],
  ];
  // Top face UVs map u along +X and v along -Z; because the quad winding starts
  // on the south edge, swap v anchors to keep the texture upright.
  pushQuad({
    builder,
    corners,
    normal: [0, 1, 0],
    uv: { u0: uv.u0, u1: uv.u1, v0: uv.v1, v1: uv.v0 },
  });
}

type SideDirection = 'north' | 'south' | 'west' | 'east';

interface WallQuadSet {
  normal: Vec3Tuple;
  top: [Vec3Tuple, Vec3Tuple, Vec3Tuple, Vec3Tuple];
  bottom: [Vec3Tuple, Vec3Tuple, Vec3Tuple, Vec3Tuple];
}

/** Builds the two stacked quads (turf lip + strata wall) for one side. */
function sideWallQuads(
  tx: number,
  tz: number,
  direction: SideDirection,
): WallQuadSet {
  const x0 = tx;
  const x1 = tx + 1;
  const z0 = tz;
  const z1 = tz + 1;
  const top = 0;
  const lipBottom = -renderConfig.world.islandLipDepth;
  const bottom = -renderConfig.world.islandHeight;
  // Corners are ordered counter-clockwise when viewed from OUTSIDE the island
  // so the declared outward normal matches the triangle winding (otherwise the
  // wall is backface-culled from outside and the slab wall disappears).
  switch (direction) {
    case 'north': // z = z0, faces -Z
      return {
        normal: [0, 0, -1],
        top: [
          [x0, top, z0],
          [x1, top, z0],
          [x1, lipBottom, z0],
          [x0, lipBottom, z0],
        ],
        bottom: [
          [x0, lipBottom, z0],
          [x1, lipBottom, z0],
          [x1, bottom, z0],
          [x0, bottom, z0],
        ],
      };
    case 'south': // z = z1, faces +Z
      return {
        normal: [0, 0, 1],
        top: [
          [x1, top, z1],
          [x0, top, z1],
          [x0, lipBottom, z1],
          [x1, lipBottom, z1],
        ],
        bottom: [
          [x1, lipBottom, z1],
          [x0, lipBottom, z1],
          [x0, bottom, z1],
          [x1, bottom, z1],
        ],
      };
    case 'west': // x = x0, faces -X
      return {
        normal: [-1, 0, 0],
        top: [
          [x0, top, z1],
          [x0, top, z0],
          [x0, lipBottom, z0],
          [x0, lipBottom, z1],
        ],
        bottom: [
          [x0, lipBottom, z1],
          [x0, lipBottom, z0],
          [x0, bottom, z0],
          [x0, bottom, z1],
        ],
      };
    case 'east': // x = x1, faces +X
      return {
        normal: [1, 0, 0],
        top: [
          [x1, top, z0],
          [x1, top, z1],
          [x1, lipBottom, z1],
          [x1, lipBottom, z0],
        ],
        bottom: [
          [x1, lipBottom, z0],
          [x1, lipBottom, z1],
          [x1, bottom, z1],
          [x1, bottom, z0],
        ],
      };
  }
}

interface SideWallInput {
  builder: MeshBuilder;
  tx: number;
  tz: number;
  direction: SideDirection;
  surface: SurfaceType;
}

function addSideWall({
  builder,
  tx,
  tz,
  direction,
  surface,
}: SideWallInput): void {
  const walls = sideWallQuads(tx, tz, direction);
  const uv = sideUV(surface);
  pushQuad({
    builder,
    corners: walls.top,
    normal: walls.normal,
    uv: uv.lip,
  });
  pushQuad({
    builder,
    corners: walls.bottom,
    normal: walls.normal,
    uv: uv.base,
  });
}

const NEIGHBORS: readonly {
  direction: SideDirection;
  dx: number;
  dz: number;
}[] = [
  { direction: 'north', dx: 0, dz: -1 },
  { direction: 'south', dx: 0, dz: 1 },
  { direction: 'west', dx: -1, dz: 0 },
  { direction: 'east', dx: 1, dz: 0 },
];

/**
 * Builds the merged island terrain geometry from the surface matrix.
 * Returns an indexed BufferGeometry with position, normal and uv attributes.
 */
export function createIslandGeometry(
  options: IslandBuildOptions = {},
): THREE.BufferGeometry {
  const map = options.map ?? buildSurfaceMap(options.seed);
  const builder = createBuilder();

  for (const [key, surface] of map.cells) {
    const [txRaw, tzRaw] = key.split(',');
    const tx = Number(txRaw);
    const tz = Number(tzRaw);
    addTopFace({ builder, tx, tz, surface, hash: cellHash(tx, tz) });

    // Perimeter cells get vertical side walls wherever the neighbor is void.
    for (const neighbor of NEIGHBORS) {
      const nSurface = surfaceAt(map, tx + neighbor.dx, tz + neighbor.dz);
      if (nSurface === null) {
        addSideWall({
          builder,
          tx,
          tz,
          direction: neighbor.direction,
          surface,
        });
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(builder.positions, 3),
  );
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(builder.normals, 3),
  );
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(builder.uvs, 2));
  geometry.setIndex(builder.indices);
  applyTerrainVertexAO(
    geometry,
    options.layout ?? generateIslandLayout(map.seed),
  );
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** True when a cell has at least one void neighbor (needs side walls). */
export function isPerimeterCell(
  map: SurfaceMap,
  tx: number,
  tz: number,
): boolean {
  return NEIGHBORS.some(
    (neighbor) => surfaceAt(map, tx + neighbor.dx, tz + neighbor.dz) === null,
  );
}
