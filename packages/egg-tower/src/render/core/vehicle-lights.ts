import * as THREE from 'three';

/**
 * Shared night lighting for road vehicles (ambient cars and the pickup truck).
 * Daytime the head/tail lamp meshes use the shared toon palette; at night they
 * swap to unlit emissive materials and pick up an additive halo plus lit
 * pools projected onto the road (a smooth warm low-beam ahead, a small dim red
 * pool behind). Materials are shared across every vehicle and updated once per
 * frame from the nightness blend, so no per-vehicle clones or light recompiles.
 */

const HEAD_LIT_COLOR = 0xfff6cf;
const TAIL_LIT_COLOR = 0xff4b3a;
const BEAM_COLOR = 0xfff2c0;

const HEAD_GLOW_OPACITY = 0.32;
const TAIL_GLOW_OPACITY = 0.22;
const BEAM_OPACITY = 0.55;
/** Rear pool is much dimmer than the headlight beam on the road. */
const TAIL_BEAM_OPACITY = 0.16;

export interface VehicleLights {
  headLit: THREE.MeshBasicMaterial;
  tailLit: THREE.MeshBasicMaterial;
  headGlow: THREE.MeshBasicMaterial;
  tailGlow: THREE.MeshBasicMaterial;
  beam: THREE.ShaderMaterial;
  tailBeam: THREE.MeshBasicMaterial;
}

/**
 * Uniforms for the shared low-beam shader (per-vehicle width is a vertex
 * attribute, so one material serves cars and the truck).
 */
export interface BeamUniforms {
  [name: string]: { value: number | THREE.Color };
  uColor: { value: THREE.Color };
  uOpacity: { value: number };
  uGain: { value: number };
  uReach: { value: number };
  uHalfAngle: { value: number };
  uShoulderStart: { value: number };
  uShoulderTaper: { value: number };
  uSideSoftness: { value: number };
  uDistanceFalloff: { value: number };
}

/**
 * Shared low-beam shader: a smooth wedge on the road plane whose near end is
 * as wide as the car body, widens to a shoulder and tapers at the far cutoff.
 * Computed per-fragment (no facets/bands), additive, with soft side and
 * distance falloff.
 */
function createBeamMaterial(): THREE.ShaderMaterial {
  const uniforms: BeamUniforms = {
    uColor: { value: new THREE.Color(BEAM_COLOR) },
    uOpacity: { value: 0 },
    // Relative surface-light gain (matches the previous fan brightness).
    uGain: { value: 1.3 },
    // Beam reach along the road from the bumper (world units).
    uReach: { value: 2.8 },
    // Half-angle of the widening fan (radians).
    uHalfAngle: { value: THREE.MathUtils.degToRad(34) },
    // t at which the fan reaches its widest/shoulder.
    uShoulderStart: { value: 0.7 },
    uShoulderTaper: { value: 0.55 },
    // Where side falloff begins relative to the fan half-width.
    uSideSoftness: { value: 0.45 },
    // Exponent of the far-cutoff fade.
    uDistanceFalloff: { value: 1.5 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec2 aPlane;
      attribute float aCarHalfWidth;
      varying vec2 vPlane;
      varying float vCarHalfWidth;
      void main() {
        // aPlane is the beam's own (lateral, forward-distance) coordinates.
        vPlane = aPlane;
        vCarHalfWidth = aCarHalfWidth;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uGain;
      uniform float uReach;
      uniform float uHalfAngle;
      uniform float uShoulderStart;
      uniform float uShoulderTaper;
      uniform float uSideSoftness;
      uniform float uDistanceFalloff;
      varying vec2 vPlane;
      varying float vCarHalfWidth;
      void main() {
        float z = vPlane.y;
        float ax = abs(vPlane.x);
        if (z <= 0.0 || z >= uReach) {
          discard;
        }
        float t = z / uReach;
        // Fan half-width profile: tapers after the shoulder.
        float shoulder = t < uShoulderStart
          ? t / uShoulderStart
          : 1.0 - (t - uShoulderStart) * uShoulderTaper;
        float fanHalf = sin(uHalfAngle) * tan(uHalfAngle) * uReach * t *
          shoulder * 1.15;
        // Near end starts at almost the full car width, then blends out to
        // the widening fan over the first part of the reach.
        float blend = smoothstep(0.0, 0.5, t);
        float halfWidth = mix(
          vCarHalfWidth,
          max(vCarHalfWidth, fanHalf),
          blend * blend * (3.0 - 2.0 * blend)
        );
        // Soft side falloff from the centreline to the wedge edge.
        float side = 1.0 - smoothstep(uSideSoftness, 1.0, ax / max(halfWidth, 1e-4));
        // Soft far cutoff: bright near the car, fading to nothing at reach.
        float dist = pow(clamp(1.0 - t, 0.0, 1.0), uDistanceFalloff);
        float intensity = clamp(side * dist * uGain * uOpacity, 0.0, 1.0);
        // Additive blending multiplies the source by alpha, so pre-multiply
        // the color and output alpha 1 to avoid squaring the falloff.
        gl_FragColor = vec4(uColor * intensity, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  material.userData = { ...material.userData, eggTowerOwned: true };
  return material;
}

function createGlowMaterial(color: number): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  material.userData = { ...material.userData, eggTowerOwned: true };
  return material;
}

function createBeamPoolMaterial(color: number): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexColors: true,
    toneMapped: false,
  });
  material.userData = { ...material.userData, eggTowerOwned: true };
  return material;
}

function createLitMaterial(color: number): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    color,
    toneMapped: false,
  });
  material.userData = { ...material.userData, eggTowerOwned: true };
  return material;
}

export function createVehicleLights(): VehicleLights {
  // Owned materials: their meshes live in the world scene, so `disposeObject`
  // releases them at teardown via the `eggTowerOwned` flag.
  return {
    headLit: createLitMaterial(HEAD_LIT_COLOR),
    tailLit: createLitMaterial(TAIL_LIT_COLOR),
    headGlow: createGlowMaterial(HEAD_LIT_COLOR),
    tailGlow: createGlowMaterial(TAIL_LIT_COLOR),
    beam: createBeamMaterial(),
    tailBeam: createBeamPoolMaterial(TAIL_LIT_COLOR),
  };
}

/** A lamp mesh whose material swaps between the day toon and night emissive. */
export interface VehicleLamp {
  mesh: THREE.Mesh;
  day: THREE.Material;
  night: THREE.Material;
}

/**
 * Swaps the given lamp meshes to their night materials and updates the shared
 * glow/pool opacities from nightness. Returns the clamped glow (0 when off) so
 * each vehicle view can hide its own glow/pool meshes.
 */
export function syncVehicleLights(
  lights: VehicleLights,
  lamps: readonly VehicleLamp[],
  nightness: number,
): number {
  const glow = Math.min(1, Math.max(0, nightness));
  const lit = glow > 0.04;
  for (const lamp of lamps) {
    lamp.mesh.material = lit ? lamp.night : lamp.day;
  }
  const active = lit ? glow : 0;
  lights.headGlow.opacity = active * HEAD_GLOW_OPACITY;
  lights.tailGlow.opacity = active * TAIL_GLOW_OPACITY;
  lights.beam.uniforms.uOpacity.value = active * BEAM_OPACITY;
  lights.tailBeam.opacity = active * TAIL_BEAM_OPACITY;
  return active;
}
