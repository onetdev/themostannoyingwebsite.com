import * as THREE from 'three';
import { EGG_TOWER_CONFIG } from '#/config';
import { DEFAULT_ISLAND_SEED } from '#/game';
import { createIslandGeometry } from '#/render/world/island';
import { createGableGeometry } from './geometry';
import { createMaterials, type Materials } from './materials';

/**
 * Flat decal plane size in world units. Ground-level overlays (debug grid,
 * wheat-field soil, hatch decals) are drawn on a plane of this size and
 * scaled to their rectangle; it is not the island footprint.
 */
const worldConfig = EGG_TOWER_CONFIG.render.world;

export const GROUND_WIDTH = worldConfig.groundWidth;
export const GROUND_DEPTH = worldConfig.groundDepth;

/**
 * Shared render world for the farm: one three.js scene with cached primitives
 * (scaled unit geometries) and a shared toon-material palette. `gl` stays on
 * the interface for compatibility with the builders, but it now carries the
 * WebGL renderer that owns shadows and tone mapping.
 */
export interface FarmWorld {
  gl: THREE.WebGLRenderer;
  scene: THREE.Scene;
  /** Authored surface matrix the island/nav/debug all read (set by environment). */
  surfaceMap?: import('#/game').SurfaceMap;
  /** Seed the island geometry and apron layout were generated from. */
  islandSeed: number;
  /** Surrounding water plane, if built. */
  water?: import('#/render/world/water').WaterPlane;
  /** Shared wind uniforms for instanced foliage sway. */
  wind?: import('#/render/world/wind').WindUniforms;
  /** Free shared geometries/materials/textures owned by this world. */
  dispose: () => void;
  geometries: {
    box: THREE.BufferGeometry;
    sphere: THREE.BufferGeometry;
    cylinder: THREE.BufferGeometry;
    gable: THREE.BufferGeometry;
    ground: THREE.BufferGeometry;
    island: THREE.BufferGeometry;
  };
  materials: Materials;
  /** Extra owned resources (atlas texture, water plane) freed on dispose. */
  extraDisposers?: (() => void)[];
}

export type Geometry =
  | FarmWorld['geometries']['box']
  | FarmWorld['geometries']['sphere']
  | FarmWorld['geometries']['cylinder']
  | FarmWorld['geometries']['gable']
  | FarmWorld['geometries']['ground']
  | FarmWorld['geometries']['island'];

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
  islandSeed: number = DEFAULT_ISLAND_SEED,
): FarmWorld {
  const scene = new THREE.Scene();
  const geometries = {
    box: createBoxGeometry(),
    sphere: createSphereGeometry(),
    cylinder: createCylinderGeometry(0.5, 0.5, 1, 10),
    gable: createGableGeometry(),
    ground: createGroundGeometry(),
    // Merged terrain mesh built from the seed-driven surface matrix (one draw
    // call, no per-cell objects).
    island: createIslandGeometry({ seed: islandSeed }),
  };
  const materials = createMaterials();
  // Note: gradient maps are module-level shared textures; never dispose them
  // here or closing one scene would break another.
  const dispose = () => {
    for (const geometry of Object.values(geometries)) {
      geometry.dispose();
    }
    for (const material of Object.values(materials)) {
      if (material instanceof THREE.Material) {
        material.dispose();
      }
    }
    for (const disposeExtra of extraDisposers) {
      disposeExtra();
    }
  };
  const extraDisposers: (() => void)[] = [];
  return {
    gl: renderer as THREE.WebGLRenderer,
    scene,
    dispose,
    geometries,
    materials,
    extraDisposers,
    islandSeed: islandSeed >>> 0,
  };
}
