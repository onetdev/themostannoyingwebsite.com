import * as THREE from 'three';
import { createGableGeometry } from './geometry';
import { createMaterials, type Materials } from './materials';

/**
 * Ground plane width in world units.
 *
 * 76 is a framing number, not a farm measurement: it must stay >= the widest
 * span the follow camera can see, so the plane never runs out before the view
 * does. The widest case is an ultrawide viewport at the camera's westmost
 * focus, where the visible top corners reach x = -37.6 .. 34.6. That span
 * depends on aspect ratio and camera pitch, so it is not derived from
 * `FARM_BOUNDS` — widening the farm does not widen the view, and widening the
 * view does not widen the farm. See the view bounds in `camera-fit.ts`.
 */
export const GROUND_WIDTH = 76;
export const GROUND_DEPTH = 64;

/**
 * Shared render world for the farm: one three.js scene with cached primitives
 * (scaled unit geometries) and a shared toon-material palette. `gl` stays on
 * the interface for compatibility with the builders, but it now carries the
 * WebGL renderer that owns shadows and tone mapping.
 */
export interface FarmWorld {
  gl: THREE.WebGLRenderer;
  scene: THREE.Scene;
  /** Free shared geometries/materials/textures owned by this world. */
  dispose: () => void;
  geometries: {
    box: THREE.BufferGeometry;
    sphere: THREE.BufferGeometry;
    cylinder: THREE.BufferGeometry;
    gable: THREE.BufferGeometry;
    ground: THREE.BufferGeometry;
  };
  materials: Materials;
}

export type Geometry =
  | FarmWorld['geometries']['box']
  | FarmWorld['geometries']['sphere']
  | FarmWorld['geometries']['cylinder']
  | FarmWorld['geometries']['gable']
  | FarmWorld['geometries']['ground'];

// Unit geometries keep every builder's position/scale numbers consistent.
function createBoxGeometry(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(1, 1, 1);
}

function createSphereGeometry(): THREE.BufferGeometry {
  return new THREE.SphereGeometry(0.5, 10, 7);
}

function createCylinderGeometry(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  radialSegments: number,
): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(
    radiusTop,
    radiusBottom,
    height,
    radialSegments,
  );
}

function createGroundGeometry(): THREE.BufferGeometry {
  // PlaneGeometry lies in XY; builders rotate ground patches down onto XZ.
  return new THREE.PlaneGeometry(GROUND_WIDTH, GROUND_DEPTH);
}

/**
 * Builds the shared render world. Pass `null` in headless contexts (the GLB
 * export script) where no WebGL renderer exists; builders never touch `gl`
 * except to pass it through.
 */
export function createFarmWorld(
  renderer: THREE.WebGLRenderer | null,
): FarmWorld {
  const scene = new THREE.Scene();
  const geometries = {
    box: createBoxGeometry(),
    sphere: createSphereGeometry(),
    cylinder: createCylinderGeometry(0.5, 0.5, 1, 10),
    gable: createGableGeometry(),
    ground: createGroundGeometry(),
  };
  const materials = createMaterials();
  // Note: gradient maps are module-level shared textures; never dispose them
  // here or closing one scene (e.g. the showcase) would break another.
  const dispose = () => {
    for (const geometry of Object.values(geometries)) {
      geometry.dispose();
    }
    for (const material of Object.values(materials)) {
      if (material instanceof THREE.Material) {
        material.dispose();
      }
    }
  };
  return {
    gl: renderer as THREE.WebGLRenderer,
    scene,
    dispose,
    geometries,
    materials,
  };
}
