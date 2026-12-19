import * as THREE from 'three';

type Vec3 = [number, number, number];

function subtract(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalize(v: Vec3): Vec3 {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
}

interface TriangleBuffer {
  positions: number[];
  normals: number[];
}

function pushFlatTriangle(
  buffer: TriangleBuffer,
  vertices: [Vec3, Vec3, Vec3],
) {
  const [a, b, c] = vertices;
  const normal = normalize(cross(subtract(b, a), subtract(c, a)));
  for (const vertex of vertices) {
    buffer.positions.push(vertex[0], vertex[1], vertex[2]);
    buffer.normals.push(normal[0], normal[1], normal[2]);
  }
}

/**
 * Unit triangular prism used for barn gable ends. Spans x/z in [-0.5, 0.5]
 * with the ridge at y = 1 and the base at y = 0.
 */
export function createGableGeometry(): THREE.BufferGeometry {
  const a: Vec3 = [-0.5, 0, -0.5];
  const b: Vec3 = [-0.5, 0, 0.5];
  const c: Vec3 = [-0.5, 1, 0];
  const d: Vec3 = [0.5, 0, -0.5];
  const e: Vec3 = [0.5, 0, 0.5];
  const f: Vec3 = [0.5, 1, 0];
  const buffer: TriangleBuffer = { positions: [], normals: [] };
  const triangles: Array<[Vec3, Vec3, Vec3]> = [
    [a, b, c],
    [d, f, e],
    [b, e, f],
    [b, f, c],
    [a, c, f],
    [a, f, d],
  ];
  for (const triangle of triangles) {
    pushFlatTriangle(buffer, triangle);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(buffer.positions, 3),
  );
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(buffer.normals, 3),
  );
  return geometry;
}
