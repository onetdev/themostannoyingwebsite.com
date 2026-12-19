import {
  Box,
  Cylinder,
  type OGLRenderingContext,
  Plane,
  Sphere,
  Transform,
} from 'ogl';
import { createGableGeometry } from './geometry';
import { createMaterials, type Materials } from './materials';

export const GROUND_WIDTH = 40;
export const GROUND_DEPTH = 38;

export interface FarmWorld {
  gl: OGLRenderingContext;
  scene: Transform;
  geometries: {
    box: Box;
    sphere: Sphere;
    cylinder: Cylinder;
    pyramid: Cylinder;
    gable: ReturnType<typeof createGableGeometry>;
    ground: Plane;
  };
  materials: Materials;
}

export type Geometry =
  | FarmWorld['geometries']['box']
  | FarmWorld['geometries']['sphere']
  | FarmWorld['geometries']['cylinder']
  | FarmWorld['geometries']['pyramid']
  | FarmWorld['geometries']['gable']
  | FarmWorld['geometries']['ground'];

export function createFarmWorld(gl: OGLRenderingContext): FarmWorld {
  return {
    gl,
    scene: new Transform(),
    geometries: {
      box: new Box(gl),
      sphere: new Sphere(gl, {
        radius: 0.5,
        widthSegments: 10,
        heightSegments: 7,
      }),
      cylinder: new Cylinder(gl, {
        radiusTop: 0.5,
        radiusBottom: 0.5,
        height: 1,
        radialSegments: 10,
      }),
      pyramid: new Cylinder(gl, {
        radiusTop: 0.02,
        radiusBottom: 0.5,
        height: 1,
        radialSegments: 4,
      }),
      gable: createGableGeometry(gl),
      ground: new Plane(gl, { width: GROUND_WIDTH, height: GROUND_DEPTH }),
    },
    materials: createMaterials(gl),
  };
}
