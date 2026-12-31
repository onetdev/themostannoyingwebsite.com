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
/**
 * Half-angle of each faint connecting cone (radians). Kept narrow so the two
 * volumes stay inside the car's lane.
 */
const BEAM_HALF_ANGLE = 0.16;
const BEAM_SEGMENTS = 16;
/** Width (across the lane) of the lit ground pool in world units. */
const POOL_WIDTH = 1.9;
/** Length (along the road) of the lit ground pool in world units. */
const POOL_LENGTH = 2.4;
const POOL_SEGMENTS = 20;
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
  halfAngle: number,
): THREE.BufferGeometry {
  // Oblique cone in vehicle space: apex at the lamp (origin), base disc flat
  // on the road plane `drop` below and `reach` ahead along local +Z. The base
  // is a circle on the road, not a cap perpendicular to the axis, so the cone
  // never dips through the asphalt. Vertex alpha fades from the faint apex to
  // zero at the rim; the lit pool is a separate, single oval mesh.
  const drop = Math.max(0.01, lampHeight - BEAM_GROUND_Y);
  const rimRadius = Math.tan(halfAngle) * Math.hypot(reach, drop);

  const positions: number[] = [0, 0, 0];
  const colors: number[] = [CONE_BRIGHTNESS, CONE_BRIGHTNESS, CONE_BRIGHTNESS];
  const indices: number[] = [];
  for (let index = 0; index < BEAM_SEGMENTS; index += 1) {
    const angle = (index / BEAM_SEGMENTS) * Math.PI * 2;
    positions.push(
      Math.cos(angle) * rimRadius,
      -drop,
      reach + Math.sin(angle) * rimRadius,
    );
    colors.push(0, 0, 0);
  }
  for (let index = 0; index < BEAM_SEGMENTS; index += 1) {
    const next = (index + 1) % BEAM_SEGMENTS;
    indices.push(0, 1 + index, 1 + next);
  }
  return buildFanGeometry(positions, colors, indices);
}

function createBeamPoolGeometry(
  halfWidth: number,
  halfLength: number,
): THREE.BufferGeometry {
  // Flat ellipse on the road plane (local XZ, centred at the origin): the
  // projected light pool. Bright at the centre, fading to zero at the rim.
  const positions: number[] = [0, 0, 0];
  const colors: number[] = [1, 1, 1];
  const indices: number[] = [];
  for (let index = 0; index < POOL_SEGMENTS; index += 1) {
    const angle = (index / POOL_SEGMENTS) * Math.PI * 2;
    positions.push(
      Math.cos(angle) * halfWidth,
      0,
      Math.sin(angle) * halfLength,
    );
    colors.push(0, 0, 0);
  }
  for (let index = 0; index < POOL_SEGMENTS; index += 1) {
    const next = (index + 1) % POOL_SEGMENTS;
    indices.push(0, 1 + index, 1 + next);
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
  // meets the light source. Both lamps share the same height, so one geometry
  // serves them all.
  const lampHeight = spec.headPositions[0]?.[1] ?? 0.4;
  const coneGeometry = createBeamConeGeometry(
    lampHeight,
    BEAM_REACH,
    BEAM_HALF_ANGLE,
  );
  world.extraDisposers?.push(() => coneGeometry.dispose());
  const beams = spec.headPositions.map(([x, y, z]) => {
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
  const headMidX =
    spec.headPositions.reduce((sum, [x]) => sum + x, 0) /
    Math.max(1, spec.headPositions.length);
  const headMidZ =
    spec.headPositions.reduce((sum, [, , z]) => sum + z, 0) /
    Math.max(1, spec.headPositions.length);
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
