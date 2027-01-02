import * as THREE from 'three';
import { renderConfig, worldConfig } from '#/config';

import { createIslandGeometry } from '#/render/world/island';
import { createGableGeometry } from './geometry';
import { createMaterials, type Materials } from './materials';
import { applyHeightVertexAO, ensureVertexColor } from './vertex-ao';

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
// Each one carries a height-ramp vertex-AO attribute (soft underside / ground
// contact darkening) that the vertex-color toon materials multiply in.
function createBoxGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  applyHeightVertexAO(geometry);
  return geometry;
}

function createSphereGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(0.5, 10, 7);
  applyHeightVertexAO(geometry);
  return geometry;
}

function createCylinderGeometry(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  radialSegments: number,
): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(
    radiusTop,
    radiusBottom,
    height,
    radialSegments,
  );
  applyHeightVertexAO(geometry);
  return geometry;
}

function createSharedGableGeometry(): THREE.BufferGeometry {
  const geometry = createGableGeometry();
  applyHeightVertexAO(geometry);
  return geometry;
}

function createGroundGeometry(): THREE.BufferGeometry {
  // PlaneGeometry lies in XY; builders rotate ground patches down onto XZ, so
  // a Y height ramp would print across the ground instead of up it. Keep it
  // flat white and let the terrain material carry its own baked AO.
  const geometry = new THREE.PlaneGeometry(
    renderConfig.world.groundWidth,
    renderConfig.world.groundDepth,
  );
  ensureVertexColor(geometry);
  return geometry;
}

/**
 * Builds the shared render world. Pass `null` in headless contexts (the GLB
 * export script) where no WebGL renderer exists; builders never touch `gl`
 * except to pass it through.
 */
export function createFarmWorld(
  renderer: THREE.WebGLRenderer | null,
  islandSeed: number = worldConfig.defaultIslandSeed,
): FarmWorld {
  const scene = new THREE.Scene();
  const geometries = {
    box: createBoxGeometry(),
    sphere: createSphereGeometry(),
    cylinder: createCylinderGeometry(0.5, 0.5, 1, 10),
    gable: createSharedGableGeometry(),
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
