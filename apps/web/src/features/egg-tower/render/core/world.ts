import * as THREE from 'three';
import { createGableGeometry } from './geometry';
import { createMaterials, type Materials } from './materials';

/**
 * Ground plane width in world units.
 *
 * 76 is a framing number, not a farm measurement: it must stay >= the widest
 * span the camera can see, so the plane never runs out before the view does.
 *
 * The camera is orthographic isometric with no yaw, so the visible ground width
 * is simply the frustum width — the same at every depth row, with no pitch or
 * near/far spread to account for. That makes the widest view the widest
 * viewport, not a particular focus position: an ultrawide screen is the binding
 * case at about 44.8 world units wide
 * (`VIEW_SIZE * aspect * responsiveScale()` = 21 * 2.37 * 0.9 at 2560x1080).
 * The span follows aspect ratio alone, so it is not derived from `FARM_BOUNDS` —
 * widening the farm does not widen the view, and widening the view does not
 * widen the farm. See the frustum setup in `camera.ts`.
 *
 * The floating dirt island derives its footprint from these two values, so the
 * island always covers the grass plane however the plane is resized.
 */
export const GROUND_WIDTH = 76;
export const GROUND_DEPTH = 64;

/**
 * Corner rounding of the floating dirt island, in world units. A rounded box
 * only keeps its flat top face inset from the outer footprint by this radius
 * on every side, so the footprint has to overshoot the grass plane by at least
 * `2 * ISLAND_RADIUS` for the plane to sit inside that flat face.
 */
export const ISLAND_RADIUS = 0.55;

/** Extra footprint overshoot past `2 * ISLAND_RADIUS`, so the flat top face
 * clears the grass plane edge by a visible sliver instead of exactly touching. */
export const ISLAND_LIP = 0.2;

/** Island block height in world units; keeps the map reading as a diorama. */
export const ISLAND_DEPTH = 2.6;

/**
 * Island footprint. The grass plane's corners are the tightest constraint: the
 * flat top face spans `footprint - 2 * ISLAND_RADIUS`, and its own corners are
 * then rounded by `ISLAND_RADIUS` again, so a purely axis-aligned overshoot of
 * `2 * ISLAND_RADIUS` is the geometric minimum, not a comfortable fit.
 */
export const ISLAND_FOOTPRINT_WIDTH =
  GROUND_WIDTH + 2 * ISLAND_RADIUS + ISLAND_LIP;
export const ISLAND_FOOTPRINT_DEPTH =
  GROUND_DEPTH + 2 * ISLAND_RADIUS + ISLAND_LIP;

/** Island top face. The grass plane sits at y = -0.01, so the island top is
 * pushed just under it to hide the seam without z-fighting. */
export const ISLAND_TOP_Y = -0.05;

/** Mesh centre: half the block height below the top face. */
export const ISLAND_CENTER_Y = ISLAND_TOP_Y - ISLAND_DEPTH / 2;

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
    island: THREE.BufferGeometry;
  };
  materials: Materials;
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
 * Wall bands of the island, bottom to top, as fractions of the block height,
 * matching the material order in `ISLAND_BAND_MATERIALS`: deep base, rock seam,
 * dirt wall, turf lip.
 *
 * These are hand-picked vertical strata, not corners of the rounded profile:
 * the island is extruded as a stack of horizontal steps, so every band is a
 * real horizontal ring of the wall rather than the corner arcs.
 */
const ISLAND_BAND_EDGES = [0.16, 0.26, 0.9] as const;

/** One entry per band, in the same bottom-to-top order as the edges. */
export const ISLAND_BAND_MATERIALS = [
  'islandDirtDeep',
  'islandRock',
  'islandDirt',
  'islandGrassLip',
] as const;

/**
 * Horizontal wall steps. The extrusion needs interior steps so the wall is cut
 * into rows a height test can separate; one step would give a single tall quad
 * whose triangles span the whole wall and banding would collapse into stripes.
 */
const ISLAND_WALL_STEPS = 12;

/** Bevel used to round the bottom and top rims of the block. */
const ISLAND_BEVEL = 0.18;

/** Straight-segment count per rounded plan corner. */
const ISLAND_CORNER_SEGMENTS = 6;

/**
 * Rounded footprint outline in plan view. Built as an explicit polygon rather
 * than with `quadraticCurveTo` so the corner tangent points land exactly where
 * the radius math expects, which keeps the flat top face a predictable size.
 */
function createIslandOutline(width: number, depth: number, radius: number) {
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const shape = new THREE.Shape();
  const corners = [
    { cx: halfWidth - radius, cz: -halfDepth + radius, from: -Math.PI / 2 },
    { cx: halfWidth - radius, cz: halfDepth - radius, from: 0 },
    { cx: -halfWidth + radius, cz: halfDepth - radius, from: Math.PI / 2 },
    { cx: -halfWidth + radius, cz: -halfDepth + radius, from: Math.PI },
  ];
  for (const { cx, cz, from } of corners) {
    for (let step = 0; step <= ISLAND_CORNER_SEGMENTS; step += 1) {
      const angle = from + (step / ISLAND_CORNER_SEGMENTS) * (Math.PI / 2);
      const x = cx + Math.cos(angle) * radius;
      const z = cz + Math.sin(angle) * radius;
      if (step === 0 && from === -Math.PI / 2) {
        shape.moveTo(x, z);
      } else {
        shape.lineTo(x, z);
      }
    }
  }
  shape.closePath();
  return shape;
}

/**
 * Re-groups a triangle soup into height bands so one mesh can paint a turf lip,
 * a dirt wall, a rock seam and a deep base. `addMesh` takes a single program
 * for most builders, but `Mesh` accepts a material array indexed by group, so
 * the island stays one object with four material bands instead of four meshes.
 */
function groupByHeightBand(
  geometry: THREE.BufferGeometry,
): THREE.BufferGeometry {
  // `ExtrudeGeometry` is already non-indexed; calling `toNonIndexed` again only
  // logs a warning and returns the same geometry.
  const source = geometry.index === null ? geometry : geometry.toNonIndexed();
  const positions = source.attributes.position as THREE.BufferAttribute;
  const normals = source.attributes.normal as THREE.BufferAttribute;
  const box = new THREE.Box3().setFromBufferAttribute(positions);
  const height = box.max.y - box.min.y;
  const bandCount = ISLAND_BAND_EDGES.length + 1;
  const buckets: number[][] = Array.from({ length: bandCount }, () => []);
  const normalBuckets: number[][] = Array.from({ length: bandCount }, () => []);
  for (let triangle = 0; triangle < positions.count; triangle += 3) {
    const centroidY =
      (positions.getY(triangle) +
        positions.getY(triangle + 1) +
        positions.getY(triangle + 2)) /
      3;
    let band = 0;
    for (const edge of ISLAND_BAND_EDGES) {
      if ((centroidY - box.min.y) / height > edge) {
        band += 1;
      }
    }
    for (let offset = 0; offset < 3; offset += 1) {
      const index = triangle + offset;
      buckets[band].push(
        positions.getX(index),
        positions.getY(index),
        positions.getZ(index),
      );
      normalBuckets[band].push(
        normals.getX(index),
        normals.getY(index),
        normals.getZ(index),
      );
    }
  }

  const grouped = new THREE.BufferGeometry();
  const flatPositions: number[] = [];
  const flatNormals: number[] = [];
  let drawn = 0;
  buckets.forEach((bucket, band) => {
    const triangles = bucket.length / 9;
    if (triangles > 0) {
      grouped.addGroup(drawn, triangles * 3, band);
      drawn += triangles * 3;
    }
    flatPositions.push(...bucket);
    flatNormals.push(...normalBuckets[band]);
  });
  grouped.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(flatPositions, 3),
  );
  grouped.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(flatNormals, 3),
  );
  grouped.computeBoundingBox();
  grouped.computeBoundingSphere();
  return grouped;
}

/**
 * The island block: a rounded-corner plan extruded vertically, then centred on
 * the origin.
 *
 * `ExtrudeGeometry` is used instead of `RoundedBoxGeometry` for two reasons.
 * First, the addon is ESM-only and this repo's Jest config does not transform
 * `three`, so importing it would break every render test that reaches this
 * module. Second, `RoundedBoxGeometry` rounds all three axes, which on a block
 * this tall-and-wide collapses the vertical wall into corner arcs — there are
 * no flat wall rows left to paint strata into.
 */
function createIslandGeometry(): THREE.BufferGeometry {
  const shape = createIslandOutline(
    ISLAND_FOOTPRINT_WIDTH - 2 * ISLAND_BEVEL,
    ISLAND_FOOTPRINT_DEPTH - 2 * ISLAND_BEVEL,
    ISLAND_RADIUS,
  );
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: ISLAND_DEPTH - 2 * ISLAND_BEVEL,
    bevelEnabled: true,
    bevelThickness: ISLAND_BEVEL,
    bevelSize: ISLAND_BEVEL,
    bevelSegments: 2,
    curveSegments: ISLAND_CORNER_SEGMENTS,
    steps: ISLAND_WALL_STEPS,
  });
  // The shape is authored in XY and extruded along +Z; lay that down so the
  // extrusion runs along world Y and the outline becomes the plan footprint.
  geometry.rotateX(-Math.PI / 2);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox as THREE.Box3;
  geometry.translate(0, -(box.min.y + box.max.y) / 2, 0);
  geometry.computeBoundingBox();
  return groupByHeightBand(geometry);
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
    island: createIslandGeometry(),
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
