import * as THREE from 'three';
import { renderConfig } from '#/config';
import { buildSurfaceMap, surfaceAt } from '#/game';
import { sideUV, surfaceUV } from './atlas';
import { createIslandGeometry } from './island';

describe('merged island geometry', () => {
  const map = buildSurfaceMap();
  const geometry = createIslandGeometry({ map });

  it('is a single indexed BufferGeometry with position/normal/uv attributes', () => {
    expect(geometry).toBeInstanceOf(THREE.BufferGeometry);
    expect(geometry.index).not.toBeNull();
    expect(geometry.attributes.position).toBeDefined();
    expect(geometry.attributes.normal).toBeDefined();
    expect(geometry.attributes.uv).toBeDefined();
  });

  it('spans only the island cells: 2 units tall (top 0 to bottom -2)', () => {
    geometry.computeBoundingBox();
    const box = geometry.boundingBox as THREE.Box3;
    expect(box.max.y).toBeCloseTo(0, 5);
    expect(box.min.y).toBeCloseTo(-renderConfig.world.islandHeight, 5);
    // Top faces at y=0 and side walls extend down by the full island height.
    expect(renderConfig.world.islandLipDepth).toBeLessThan(
      renderConfig.world.islandHeight,
    );
  });

  it('stays within the sparse map footprint (no geometry over void)', () => {
    geometry.computeBoundingBox();
    const box = geometry.boundingBox as THREE.Box3;
    const bounds = map.bounds;
    expect(box.min.x).toBeGreaterThanOrEqual(bounds.minTX - 0.001);
    expect(box.max.x).toBeLessThanOrEqual(bounds.maxTX + 0.001);
    expect(box.min.z).toBeGreaterThanOrEqual(bounds.minTZ - 0.001);
    expect(box.max.z).toBeLessThanOrEqual(bounds.maxTZ + 0.001);
  });

  it('emits one top quad (2 triangles) per occupied cell', () => {
    const occupied = map.cells.size;
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const index = geometry.index as THREE.BufferAttribute;
    // Top faces are the first 4 vertices of every cell; count how many vertices
    // have normal pointing straight up and y=0.
    const normals = geometry.attributes.normal as THREE.BufferAttribute;
    let topVertices = 0;
    for (let i = 0; i < position.count; i += 1) {
      if (normals.getY(i) === 1 && position.getY(i) === 0) {
        topVertices += 1;
      }
    }
    expect(topVertices).toBe(occupied * 4);
    // Total triangles > top quads because perimeter cells carry side walls.
    const triangles = index.count / 3;
    expect(triangles).toBeGreaterThan(occupied * 2);
  });

  it('gives perimeter cells side walls down to the island bottom', () => {
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const normals = geometry.attributes.normal as THREE.BufferAttribute;
    let sideVertices = 0;
    let bottomVertices = 0;
    for (let i = 0; i < position.count; i += 1) {
      if (normals.getY(i) === 0) {
        sideVertices += 1;
        if (position.getY(i) === -renderConfig.world.islandHeight) {
          bottomVertices += 1;
        }
      }
    }
    expect(sideVertices).toBeGreaterThan(0);
    expect(bottomVertices).toBeGreaterThan(0);
  });

  it('points normals outward for the cardinal walls', () => {
    // North-facing wall on the top row must have normal (0,0,-1).
    expect(map.bounds.minTZ).toBeLessThan(0);
    const normals = geometry.attributes.normal as THREE.BufferAttribute;
    const count = normals.count;
    const seen = new Set<string>();
    for (let i = 0; i < count; i += 1) {
      const nx = normals.getX(i);
      const ny = normals.getY(i);
      const nz = normals.getZ(i);
      if (ny === 0) {
        seen.add(`${Math.sign(nx)},${Math.sign(ny)},${Math.sign(nz)}`);
      }
    }
    expect(seen.has('0,0,-1')).toBe(true);
    expect(seen.has('0,0,1')).toBe(true);
    expect(seen.has('-1,0,0')).toBe(true);
    expect(seen.has('1,0,0')).toBe(true);
  });

  it('winds every triangle so its geometric normal matches the vertex normal', () => {
    // Catches backface-culled walls: a side wall wound the wrong way renders
    // its declared normal but is invisible from outside (the slab wall bug).
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const normal = geometry.attributes.normal as THREE.BufferAttribute;
    const index = geometry.index as THREE.BufferAttribute;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const face = new THREE.Vector3();
    const declared = new THREE.Vector3();
    let checked = 0;
    for (let i = 0; i < index.count; i += 3) {
      const ia = index.getX(i);
      const ib = index.getX(i + 1);
      const ic = index.getX(i + 2);
      a.fromBufferAttribute(position, ia);
      b.fromBufferAttribute(position, ib);
      c.fromBufferAttribute(position, ic);
      face.crossVectors(b.clone().sub(a), c.clone().sub(a));
      if (face.lengthSq() < 1e-9) {
        continue;
      }
      face.normalize();
      declared.set(normal.getX(ia), normal.getY(ia), normal.getZ(ia));
      // Every triangle on the island must face the same way as its declared
      // vertex normal (dot > 0 means front-facing when viewed from outside).
      expect(face.dot(declared)).toBeGreaterThan(0);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('maps each surface type to a distinct top, lip, and base atlas tile', () => {
    const slots = new Set<string>();
    for (const cell of map.cells.values()) {
      const uv = surfaceUV(cell);
      const { lip, base } = sideUV(cell);
      for (const tile of [uv, lip, base]) {
        expect(tile.u0).toBeGreaterThanOrEqual(0);
        expect(tile.u1).toBeLessThanOrEqual(1);
        expect(tile.v0).toBeGreaterThanOrEqual(0);
        expect(tile.v1).toBeLessThanOrEqual(1);
      }
      slots.add(`${uv.u0},${uv.v0}`);
      slots.add(`${lip.u0},${lip.v0}`);
      slots.add(`${base.u0},${base.v0}`);
    }
    // 6 surfaces × (top + lip + base) = 18 distinct tiles.
    expect(slots.size).toBe(18);
    expect(
      renderConfig.atlas.columns * renderConfig.atlas.rows,
    ).toBeGreaterThanOrEqual(18);
  });

  it('picks the wall tiles from the cell own surface type', () => {
    // A perimeter grass cell must use grass wall tiles, not another surface's.
    const grass = sideUV('grass');
    const road = sideUV('road');
    expect(grass.lip).not.toEqual(road.lip);
    expect(grass.base).not.toEqual(road.base);
    expect(grass.base.v0).not.toEqual(surfaceUV('grass').v0);
    // Every side-wall UV must fall inside one of the per-surface wall tiles
    // (lip or base) — never a top-face tile or a different surface's wall.
    const uv = geometry.attributes.uv as THREE.BufferAttribute;
    const normals = geometry.attributes.normal as THREE.BufferAttribute;
    const wallTiles = [...new Set(map.cells.values())].flatMap((surface) => {
      const { lip, base } = sideUV(surface);
      return [lip, base];
    });
    let wallVertices = 0;
    for (let i = 0; i < normals.count; i += 1) {
      if (normals.getY(i) !== 0) {
        continue;
      }
      wallVertices += 1;
      const u = uv.getX(i);
      const v = uv.getY(i);
      const inside = wallTiles.some(
        (tile) =>
          u >= tile.u0 - 1e-6 &&
          u <= tile.u1 + 1e-6 &&
          v >= tile.v0 - 1e-6 &&
          v <= tile.v1 + 1e-6,
      );
      expect(inside).toBe(true);
    }
    expect(wallVertices).toBeGreaterThan(0);
  });

  it('uses world-aligned cells so (0,-4) is grass and the pond is water', () => {
    expect(surfaceAt(map, 0, -4)).toBe('grass');
    expect(surfaceAt(map, 5, 7)).toBe('water');
    geometry.dispose();
  });
});
