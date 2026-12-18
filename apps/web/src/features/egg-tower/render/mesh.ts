import {
  Mesh,
  type OGLRenderingContext,
  type Program,
  type Transform,
} from 'ogl';
import type { Geometry } from './world';

export interface MeshOptions {
  parent: Transform;
  geometry: Geometry;
  program: Program;
  position: [number, number, number];
  scale: [number, number, number];
  rotationY?: number;
}

export function addMesh(
  gl: OGLRenderingContext,
  { parent, geometry, program, position, scale, rotationY = 0 }: MeshOptions,
): Mesh {
  const mesh = new Mesh(gl, { geometry, program });
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.rotation.y = rotationY;
  mesh.setParent(parent);
  return mesh;
}
