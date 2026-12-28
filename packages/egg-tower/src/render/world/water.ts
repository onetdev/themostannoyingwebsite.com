import * as THREE from 'three';
import { EGG_TOWER_CONFIG } from '#/config';
import type { SurfaceMap } from '#/game';
import { ISLAND_HEIGHT } from './island';

/**
 * Surrounding backdrop plane around the island.
 *
 * The plane sits just below the island base (`-(ISLAND_HEIGHT + 0.35)`) so the
 * whole 2-unit slab wall shows above it, and it doubles as the night sky/sea
 * backdrop: a circular gradient + procedural starfield around the island that
 * fades out with `uStarStrength` at dawn. Drawn unlit with `depthTest: false`
 * and `renderOrder: -2` so it is always behind the island but above the sky
 * dome.
 */
export const WATER_LEVEL_Y = -(ISLAND_HEIGHT + 0.35);
export const WATER_MARGIN = EGG_TOWER_CONFIG.render.world.waterMargin;

export interface WaterPlane {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  uniforms: {
    uColor: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uHorizonInner: { value: THREE.Color };
    uStarStrength: { value: number };
    uTime: { value: number };
  };
}

export const WATER_NIGHT_COLORS = {
  sea: [0.004, 0.008, 0.024],
  horizon: [0.012, 0.022, 0.06],
  horizonInner: [0.02, 0.035, 0.08],
} as const;

const VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPosition;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uHorizon;
  uniform vec3 uHorizonInner;
  uniform float uStarStrength;
  uniform float uTime;
  varying vec3 vWorldPosition;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    // Radial falloff: a slightly lighter sea band hugs the island silhouette
    // while the far plane settles into a deep night navy.
    float distanceFromCenter = length(vWorldPosition.xz);
    float rim = smoothstep(18.0, 0.0, distanceFromCenter);
    vec3 color = mix(uColor, uHorizon, smoothstep(0.35, 1.0, rim));
    color = mix(color, uHorizonInner, smoothstep(12.0, 0.0, distanceFromCenter));

    if (uStarStrength > 0.001) {
      // Sparse hashed star cells over the backdrop, brighter near the island's
      // horizon. The camera looks down at the plane, so stars live on the
      // ground-side backdrop rather than the upper pole of the dome.
      vec2 grid = vWorldPosition.xz * 1.9;
      vec2 cell = floor(grid);
      float star = hash21(cell);
      if (star > 0.982) {
        vec2 local = fract(grid) - 0.5;
        float radius = 0.06 + (star - 0.982) * 3.6;
        float dotMask = smoothstep(radius, 0.0, length(local));
        float twinkle = 0.72 + 0.28 * sin(uTime * 1.6 + star * 60.0);
        color += vec3(0.95, 0.97, 1.0) * dotMask * twinkle * uStarStrength * 0.9;
      }
    }
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const DAY_SEA = new THREE.Color('#2f6f8f');
const NIGHT_SEA = new THREE.Color(...WATER_NIGHT_COLORS.sea);
const NIGHT_HORIZON = new THREE.Color(...WATER_NIGHT_COLORS.horizon);
const NIGHT_HORIZON_INNER = new THREE.Color(...WATER_NIGHT_COLORS.horizonInner);

export function createWaterPlane(map: SurfaceMap): WaterPlane {
  const bounds = map.bounds;
  const width = bounds.maxTX - bounds.minTX + WATER_MARGIN * 2;
  const depth = bounds.maxTZ - bounds.minTZ + WATER_MARGIN * 2;
  const centerX = (bounds.minTX + bounds.maxTX) / 2;
  const centerZ = (bounds.minTZ + bounds.maxTZ) / 2;

  const geometry = new THREE.PlaneGeometry(width, depth, 1, 1);
  geometry.rotateX(-Math.PI / 2);
  const uniforms = {
    uColor: { value: DAY_SEA.clone() },
    uHorizon: { value: DAY_SEA.clone() },
    uHorizonInner: { value: DAY_SEA.clone() },
    uStarStrength: { value: 0 },
    uTime: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: false,
    depthWrite: true,
    depthTest: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(centerX, WATER_LEVEL_Y, centerZ);
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  mesh.renderOrder = -2;
  return { mesh, material, uniforms };
}

/**
 * Recolours the backdrop from the shared day-night curve: daytime sea blue
 * fades to a near-black navy rim at night, with stars fading in with
 * `lighting.starStrength`.
 */
export function updateWaterPlane(
  plane: WaterPlane,
  lighting: { starStrength: number; ambient: number },
  timeSeconds: number,
): void {
  // Nightness derived from ambient (same range as getNightness): 0 day, 1 night.
  const night = Math.min(
    1,
    Math.max(0, (0.58 - lighting.ambient) / (0.58 - 0.16)),
  );
  plane.uniforms.uColor.value.copy(DAY_SEA).lerp(NIGHT_SEA, night);
  plane.uniforms.uHorizon.value.copy(DAY_SEA).lerp(NIGHT_HORIZON, night);
  plane.uniforms.uHorizonInner.value
    .copy(DAY_SEA)
    .lerp(NIGHT_HORIZON_INNER, night);
  plane.uniforms.uStarStrength.value = lighting.starStrength;
  plane.uniforms.uTime.value = timeSeconds;
}

export function disposeWaterPlane(plane: WaterPlane): void {
  plane.mesh.geometry.dispose();
  plane.material.dispose();
}
