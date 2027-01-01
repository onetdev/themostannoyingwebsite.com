import * as THREE from 'three';
import {
  syncVehicleLights,
  type VehicleLamp,
  type VehicleLights,
} from '#/render/core/vehicle-lights';
import type { FarmWorld } from '#/render/core/world';

/**
 * Night light rig for one road vehicle: lamp swaps, additive glows at each
 * head/tail lamp, a smooth low-beam wedge projected onto the road ahead (one
 * shared shader material) and a small dim red tail pool projected behind.
 * Everything is parented to the vehicle root, so it follows the body's
 * transform/scale and the chassis bop.
 */

const HEAD_GLOW_SCALE = 0.34;
const TAIL_GLOW_SCALE = 0.26;
/** Offset of the beam origin ahead of the lamp midpoint (world units). */
const BEAM_ORIGIN_OFFSET = 0.15;
/** Distance from the beam origin to the far cutoff of the low beam. */
const BEAM_REACH = 2.8;
/** Far-end half-width of the trapezoid beam (world units). */
const BEAM_FAR_HALF_WIDTH = 0.85;
/** Widest half-width of the beam quad (covers the trapezoid). */
const BEAM_QUAD_HALF_WIDTH = 1.0;
/** Distance behind the tail lamps to the centre of the red tail pool. */
const TAIL_REACH = 0.55;
/** Width (across the lane) of the small tail pool in world units. */
const TAIL_POOL_WIDTH = 1.05;
/** Length (along the road) of the small tail pool in world units. */
const TAIL_POOL_LENGTH = 0.85;
const POOL_SEGMENTS = 28;
/**
 * Concentric rings of the tail pool with their brightness weight, fading out
 * smoothly toward the rim (zero slope at the edge) instead of a hard linear
 * cut from centre to edge.
 */
const POOL_RINGS = [
  { radius: 0.2, brightness: (1 - 0.2 * 0.2) ** 2 },
  { radius: 0.4, brightness: (1 - 0.4 * 0.4) ** 2 },
  { radius: 0.6, brightness: (1 - 0.6 * 0.6) ** 2 },
  { radius: 0.78, brightness: (1 - 0.78 * 0.78) ** 2 },
  { radius: 0.9, brightness: (1 - 0.9 * 0.9) ** 2 },
  { radius: 1, brightness: 0 },
];
/**
 * Overall surface-light gain applied to the pool's radial falloff so the lit
 * road reads clearly against the dark asphalt.
 */
const POOL_GAIN = 1.4;

/**
 * Low enough to sit on the road, high enough to beat the markings' z-fighting.
 * Both projections lie on this plane.
 */
const BEAM_GROUND_Y = 0.035;

export interface VehicleLightView {
  lamps: VehicleLamp[];
  glowGroup: THREE.Group;
  /** Smooth low-beam wedge projected onto the road ahead. */
  pool: THREE.Mesh;
  /** Small dim red pool projected behind the tail lamps. */
  tailPool: THREE.Mesh;
  /** Ground-plane Y the pools were placed at (for the chassis bop offset). */
  poolBaseY: number;
  tailPoolBaseY: number;
}

export interface VehicleLightSpec {
  /** Headlight lamp meshes (front, +Z local). */
  headlamps: THREE.Mesh[];
  /** Taillight lamp meshes (rear, -Z local). */
  taillamps: THREE.Mesh[];
  /** Local centers of the headlamps (glow anchors). */
  headPositions: readonly [number, number, number][];
  /** Local centers of the taillamps (glow anchors). */
  tailPositions: readonly [number, number, number][];
  /** Unit forward axis in the vehicle's local space (e.g. +X for cars). */
  forward: readonly [number, number];
  /** Half-width of the car body so the beam starts almost as wide as the car. */
  bodyHalfWidth: number;
}

/**
 * Builds a flat quad on the road plane covering the trapezoid beam. `aPlane`
 * holds the beam's own coordinates (lateral, forward distance from 0..reach),
 * `aCarHalfWidth` the vehicle's body half-width at the near end and
 * `aFarHalfWidth` the far-end width, so one shader material serves every
 * vehicle. The mesh sits at the beam origin, rotated so local +Z points along
 * the vehicle's forward axis.
 */
function createBeamQuadGeometry(
  reach: number,
  halfWidth: number,
  bodyHalfWidth: number,
  farHalfWidth: number,
): THREE.BufferGeometry {
  const positions = [
    -halfWidth,
    0,
    0,
    halfWidth,
    0,
    0,
    -halfWidth,
    0,
    reach,
    halfWidth,
    0,
    reach,
  ];
  const plane = [
    -halfWidth,
    0,
    halfWidth,
    0,
    -halfWidth,
    reach,
    halfWidth,
    reach,
  ];
  const carHalfWidths = [
    bodyHalfWidth,
    bodyHalfWidth,
    bodyHalfWidth,
    bodyHalfWidth,
  ];
  const farHalfWidths = [
    farHalfWidth,
    farHalfWidth,
    farHalfWidth,
    farHalfWidth,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute('aPlane', new THREE.Float32BufferAttribute(plane, 2));
  geometry.setAttribute(
    'aCarHalfWidth',
    new THREE.Float32BufferAttribute(carHalfWidths, 1),
  );
  geometry.setAttribute(
    'aFarHalfWidth',
    new THREE.Float32BufferAttribute(farHalfWidths, 1),
  );
  geometry.setIndex([0, 2, 1, 2, 3, 1]);
  geometry.computeVertexNormals();
  geometry.userData = { ...geometry.userData, eggTowerOwned: true };
  return geometry;
}

function createTailPoolGeometry(
  halfWidth: number,
  halfLength: number,
  gain: number,
): THREE.BufferGeometry {
  // Flat ellipse on the road plane (local XZ, centred at the origin): the
  // projected red tail pool. The centre vertex is fully lit (the bright core),
  // then concentric rings fade out smoothly toward the rim.
  const positions: number[] = [0, 0, 0];
  const colors: number[] = [1, 1, 1];
  const indices: number[] = [];
  for (const ring of POOL_RINGS) {
    for (let segment = 0; segment < POOL_SEGMENTS; segment += 1) {
      const angle = (segment / POOL_SEGMENTS) * Math.PI * 2;
      positions.push(
        Math.cos(angle) * halfWidth * ring.radius,
        0,
        Math.sin(angle) * halfLength * ring.radius,
      );
      const brightness = Math.min(1, ring.brightness * gain);
      colors.push(brightness, brightness, brightness);
    }
  }
  // Connect the bright centre fan to the first ring, then ring to ring.
  const ringStart = (ringIndex: number) => 1 + ringIndex * POOL_SEGMENTS;
  for (let segment = 0; segment < POOL_SEGMENTS; segment += 1) {
    const next = (segment + 1) % POOL_SEGMENTS;
    indices.push(0, ringStart(0) + segment, ringStart(0) + next);
  }
  for (let ringIndex = 1; ringIndex < POOL_RINGS.length; ringIndex += 1) {
    const inner = ringStart(ringIndex - 1);
    const outer = ringStart(ringIndex);
    for (let segment = 0; segment < POOL_SEGMENTS; segment += 1) {
      const next = (segment + 1) % POOL_SEGMENTS;
      indices.push(
        inner + segment,
        outer + segment,
        outer + next,
        inner + segment,
        outer + next,
        inner + next,
      );
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.userData = { ...geometry.userData, eggTowerOwned: true };
  return geometry;
}

export function createVehicleLightView(
  world: FarmWorld,
  parent: THREE.Object3D,
  lights: VehicleLights,
  spec: VehicleLightSpec,
): VehicleLightView {
  const { geometries, materials } = world;
  const lamps: VehicleLamp[] = [
    // Daytime lamps use muted "off" lenses so cars don't look lit at noon;
    // night swaps to the shared emissive lamp materials.
    ...spec.headlamps.map((mesh) => ({
      mesh,
      day: materials.headlightOff,
      night: lights.headLit,
    })),
    ...spec.taillamps.map((mesh) => ({
      mesh,
      day: materials.taillightOff,
      night: lights.tailLit,
    })),
  ];

  const glowGroup = new THREE.Group();
  parent.add(glowGroup);

  const addGlow = (
    material: THREE.Material,
    position: readonly [number, number, number],
    scale: number,
    zOffset: number,
  ) => {
    const glow = new THREE.Mesh(geometries.sphere, material);
    glow.position.set(position[0], position[1], position[2] + zOffset);
    glow.scale.setScalar(scale);
    glow.castShadow = false;
    glow.receiveShadow = false;
    glow.renderOrder = 2;
    glowGroup.add(glow);
  };
  for (const position of spec.headPositions) {
    addGlow(lights.headGlow, position, HEAD_GLOW_SCALE, 0.05);
  }
  for (const position of spec.tailPositions) {
    addGlow(lights.tailGlow, position, TAIL_GLOW_SCALE, -0.04);
  }

  const forwardAngle = Math.atan2(spec.forward[0], spec.forward[1]);
  const [forwardX, forwardZ] = spec.forward;
  const midpoint = (
    positions: readonly (readonly [number, number, number])[],
  ): [number, number] => [
    positions.reduce((sum, [x]) => sum + x, 0) / Math.max(1, positions.length),
    positions.reduce((sum, [, , z]) => sum + z, 0) /
      Math.max(1, positions.length),
  ];
  const [headMidX, headMidZ] = midpoint(spec.headPositions);
  const [tailMidX, tailMidZ] = midpoint(spec.tailPositions);
  // Beam origin sits just ahead of the lamps (between the headlights).
  const beamOriginX = headMidX + forwardX * BEAM_ORIGIN_OFFSET;
  const beamOriginZ = headMidZ + forwardZ * BEAM_ORIGIN_OFFSET;
  // Keep the shared shader's reach in sync with the mesh geometry.
  lights.beam.uniforms.uReach.value = BEAM_REACH;

  const poolGeometry = createBeamQuadGeometry(
    BEAM_REACH,
    BEAM_QUAD_HALF_WIDTH,
    spec.bodyHalfWidth,
    BEAM_FAR_HALF_WIDTH,
  );
  world.extraDisposers?.push(() => poolGeometry.dispose());
  const pool = new THREE.Mesh(poolGeometry, lights.beam);
  pool.position.set(beamOriginX, BEAM_GROUND_Y, beamOriginZ);
  pool.rotation.y = forwardAngle;
  pool.castShadow = false;
  pool.receiveShadow = false;
  pool.renderOrder = 1;
  parent.add(pool);

  // Small, dim red pool behind the tail lamps (the shared material keeps it
  // much dimmer than the headlight beam).
  const tailPoolGeometry = createTailPoolGeometry(
    TAIL_POOL_WIDTH / 2,
    TAIL_POOL_LENGTH / 2,
    POOL_GAIN,
  );
  world.extraDisposers?.push(() => tailPoolGeometry.dispose());
  const tailPool = new THREE.Mesh(tailPoolGeometry, lights.tailBeam);
  tailPool.position.set(
    tailMidX - forwardX * TAIL_REACH,
    BEAM_GROUND_Y,
    tailMidZ - forwardZ * TAIL_REACH,
  );
  tailPool.rotation.y = forwardAngle;
  tailPool.castShadow = false;
  tailPool.receiveShadow = false;
  tailPool.renderOrder = 1;
  parent.add(tailPool);

  return {
    lamps,
    glowGroup,
    pool,
    tailPool,
    poolBaseY: BEAM_GROUND_Y,
    tailPoolBaseY: BEAM_GROUND_Y,
  };
}

/**
 * Carries the light rig along with the chassis bop: glows and both ground
 * projections lift/lower with the body so the light stays attached to the car.
 */
export function syncVehicleLightBob(view: VehicleLightView, bob: number): void {
  view.glowGroup.position.y = bob;
  view.pool.position.y = view.poolBaseY + bob;
  view.tailPool.position.y = view.tailPoolBaseY + bob;
}

export function syncVehicleLightView(
  view: VehicleLightView,
  lights: VehicleLights,
  nightness: number,
  enabled = true,
): void {
  const glow = syncVehicleLights(lights, view.lamps, enabled ? nightness : 0);
  const lit = glow > 0;
  view.glowGroup.visible = lit;
  view.pool.visible = lit;
  view.tailPool.visible = lit;
}
