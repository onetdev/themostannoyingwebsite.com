import * as THREE from 'three';
import {
  syncVehicleLights,
  type VehicleLamp,
  type VehicleLights,
} from '#/render/core/vehicle-lights';
import type { FarmWorld } from '#/render/core/world';

/**
 * Night light rig for one road vehicle: lamp swaps, additive glows at each
 * head/tail lamp, two faint cones from the headlamps and one larger, lit oval
 * pool projected onto the road ahead. Everything is parented to the vehicle
 * root, so it follows the body's transform/scale.
 */

const HEAD_GLOW_SCALE = 0.34;
const TAIL_GLOW_SCALE = 0.26;
/** Distance along the road from the lamps to the centre of the light pool. */
const BEAM_REACH = 1.6;
const BEAM_SEGMENTS = 16;
/**
 * Each headlamp cone lands as a circle covering 45% of the light oval's
 * width on its side (left cone covers the left 45%, right cone the right
 * 45%, leaving a 10% soft gap in the middle).
 */
const CONE_OVAL_WIDTH_COVERAGE = 0.45;
/** Width (across the lane) of the lit ground pool in world units. */
const POOL_WIDTH = 1.9;
/** Length (along the road) of the lit ground pool in world units. */
const POOL_LENGTH = 2.4;
const POOL_SEGMENTS = 20;
/**
 * Concentric rings of the pool with their brightness weight, fading out
 * smoothly toward the rim (zero slope at the edge) instead of a hard linear
 * cut from centre to edge.
 */
const POOL_RINGS = [
  { radius: 0.3, brightness: (1 - 0.3 * 0.3) ** 2 },
  { radius: 0.55, brightness: (1 - 0.55 * 0.55) ** 2 },
  { radius: 0.75, brightness: (1 - 0.75 * 0.75) ** 2 },
  { radius: 0.9, brightness: (1 - 0.9 * 0.9) ** 2 },
  { radius: 1, brightness: 0 },
];
/**
 * Overall surface-light gain applied to the pool's radial falloff so the lit
 * road reads clearly against the dark asphalt.
 */
const POOL_GAIN = 1.4;
/**
 * Relative brightness of the visible cone volume between the lamp and the
 * road pool: the lit oval pool does the work, the connecting cone is a faint
 * 15%-brightness volume.
 */
const CONE_BRIGHTNESS = 0.15;

/**
 * Low enough to sit on the road, high enough to beat the markings' z-fighting.
 * The cones and the pool lie on this plane.
 */
const BEAM_GROUND_Y = 0.035;

export interface VehicleLightView {
  lamps: VehicleLamp[];
  glowGroup: THREE.Group;
  /** Faint cones starting at each headlamp and landing on the road ahead. */
  beams: THREE.Mesh[];
  /** Single larger oval light pool projected onto the road. */
  pool: THREE.Mesh;
}

export interface VehicleLightSpec {
  /** Headlight lamp meshes (front, +Z local). */
  headlamps: THREE.Mesh[];
  /** Taillight lamp meshes (rear, -Z local). */
  taillamps: THREE.Mesh[];
  /** Local centers of the headlamps (glow anchors + beam apices). */
  headPositions: readonly [number, number, number][];
  /** Local centers of the taillamps (glow anchors). */
  tailPositions: readonly [number, number, number][];
  /** Unit forward axis in the vehicle's local space (e.g. +X for cars). */
  forward: readonly [number, number];
}

/** Shared vertex-color + index geometry builder for the fan meshes. */
function buildFanGeometry(
  positions: number[],
  colors: number[],
  indices: number[],
): THREE.BufferGeometry {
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

function createBeamConeGeometry(
  lampHeight: number,
  reach: number,
  baseRadius: number,
  baseOffsetX: number,
): THREE.BufferGeometry {
  // Oblique cone in vehicle space: apex at the lamp (origin), base circle flat
  // on the road plane `drop` below, centred `reach` ahead and `baseOffsetX`
  // sideways (so the two cone circles cover the left/right parts of the light
  // oval). The base is a circle on the road, not a cap perpendicular to the
  // axis, so the cone never dips through the asphalt. Vertex alpha fades from
  // the faint apex to zero at the rim; the lit pool is a separate oval mesh.
  const drop = Math.max(0.01, lampHeight - BEAM_GROUND_Y);

  const positions: number[] = [0, 0, 0];
  const colors: number[] = [CONE_BRIGHTNESS, CONE_BRIGHTNESS, CONE_BRIGHTNESS];
  const indices: number[] = [];
  for (let index = 0; index < BEAM_SEGMENTS; index += 1) {
    const angle = (index / BEAM_SEGMENTS) * Math.PI * 2;
    positions.push(
      baseOffsetX + Math.cos(angle) * baseRadius,
      -drop,
      reach + Math.sin(angle) * baseRadius,
    );
    colors.push(0, 0, 0);
  }
  // Close the base as a faint disc too, so the cone lands as a circle on the
  // road while the lit oval pool overlays it with the brighter surface light.
  const baseCenter = 1 + BEAM_SEGMENTS;
  positions.push(baseOffsetX, -drop, reach);
  colors.push(CONE_BRIGHTNESS, CONE_BRIGHTNESS, CONE_BRIGHTNESS);
  for (let index = 0; index < BEAM_SEGMENTS; index += 1) {
    const next = (index + 1) % BEAM_SEGMENTS;
    indices.push(0, 1 + index, 1 + next);
    indices.push(baseCenter, 1 + next, 1 + index);
  }
  return buildFanGeometry(positions, colors, indices);
}

function createBeamPoolGeometry(
  halfWidth: number,
  halfLength: number,
): THREE.BufferGeometry {
  // Flat ellipse on the road plane (local XZ, centred at the origin): the
  // projected light pool. The centre vertex is fully lit (the bright core),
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
      const brightness = Math.min(1, ring.brightness * POOL_GAIN);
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
  return buildFanGeometry(positions, colors, indices);
}

export function createVehicleLightView(
  world: FarmWorld,
  parent: THREE.Object3D,
  lights: VehicleLights,
  spec: VehicleLightSpec,
): VehicleLightView {
  const { geometries, materials } = world;
  const lamps: VehicleLamp[] = [
    ...spec.headlamps.map((mesh) => ({
      mesh,
      day: materials.headlight,
      night: lights.headLit,
    })),
    ...spec.taillamps.map((mesh) => ({
      mesh,
      day: materials.taillight,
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

  // One faint cone per headlamp, positioned at the lamp itself so the apex
  // meets the light source. The cone's ground circle covers 45% of the light
  // oval's width on the lamp's own side (left cone -> left 45%, right -> right
  // 45%), with its base centre shifted sideways from the lamp.
  const lampHeight = spec.headPositions[0]?.[1] ?? 0.4;
  const coneRadius = (POOL_WIDTH / 2) * CONE_OVAL_WIDTH_COVERAGE;
  const coneCentreLateral = POOL_WIDTH / 2 - coneRadius;
  const headMidX =
    spec.headPositions.reduce((sum, [x]) => sum + x, 0) /
    Math.max(1, spec.headPositions.length);
  const headMidZ =
    spec.headPositions.reduce((sum, [, , z]) => sum + z, 0) /
    Math.max(1, spec.headPositions.length);
  const beams = spec.headPositions.map(([x, y, z], index) => {
    // Lateral coordinate of the lamp in the cone's local X axis (the axis
    // perpendicular to the vehicle's forward direction).
    const lateral = (x - headMidX) * forwardZ - (z - headMidZ) * forwardX;
    const side =
      Math.abs(lateral) > 1e-6 ? Math.sign(lateral) : index === 0 ? -1 : 1;
    const baseOffsetX = side * coneCentreLateral - lateral;
    const coneGeometry = createBeamConeGeometry(
      lampHeight,
      BEAM_REACH,
      coneRadius,
      baseOffsetX,
    );
    world.extraDisposers?.push(() => coneGeometry.dispose());
    const beam = new THREE.Mesh(coneGeometry, lights.beam);
    beam.position.set(x, y, z);
    beam.rotation.y = forwardAngle;
    beam.castShadow = false;
    beam.receiveShadow = false;
    beam.renderOrder = 1;
    parent.add(beam);
    return beam;
  });

  // One larger oval pool on the road, centred between the lamps and pushed
  // `reach` ahead along the vehicle's forward axis. Its local X is the lane's
  // lateral axis and its local Z is forward; the oval is stretched along the
  // road (POOL_LENGTH) so it reads as a beam landing ahead of the car.
  const poolGeometry = createBeamPoolGeometry(POOL_WIDTH / 2, POOL_LENGTH / 2);
  world.extraDisposers?.push(() => poolGeometry.dispose());
  const pool = new THREE.Mesh(poolGeometry, lights.beam);
  pool.position.set(
    headMidX + forwardX * BEAM_REACH,
    BEAM_GROUND_Y,
    headMidZ + forwardZ * BEAM_REACH,
  );
  pool.rotation.y = forwardAngle;
  pool.castShadow = false;
  pool.receiveShadow = false;
  pool.renderOrder = 1;
  parent.add(pool);

  return { lamps, glowGroup, beams, pool };
}

export function syncVehicleLightView(
  view: VehicleLightView,
  lights: VehicleLights,
  nightness: number,
): void {
  const glow = syncVehicleLights(lights, view.lamps, nightness);
  const lit = glow > 0;
  view.glowGroup.visible = lit;
  view.pool.visible = lit;
  for (const beam of view.beams) {
    beam.visible = lit;
  }
}
