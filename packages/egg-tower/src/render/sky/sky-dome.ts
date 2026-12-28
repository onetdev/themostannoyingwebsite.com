import * as THREE from 'three';
import { EGG_TOWER_CONFIG } from '#/config';
import type { DayNightLighting } from '#/render/core/day-night';

/**
 * Gradient sky dome with procedural stars.
 *
 * One inverted sphere drawn behind everything (`depthTest: false`,
 * `renderOrder: -100`, `fog: false`). The fragment shader blends the horizon
 * colour into the zenith colour by view elevation and overlays a sparse
 * hash-based starfield whose strength comes from `lighting.starStrength`.
 * No textures, one draw call.
 */

export const SKY_DOME_RADIUS = EGG_TOWER_CONFIG.render.world.skyDomeRadius;

export interface SkyDome {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  uniforms: {
    uHorizon: { value: THREE.Color };
    uTop: { value: THREE.Color };
    uStarStrength: { value: number };
    uTime: { value: number };
  };
}

const VERTEX_SHADER = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uHorizon;
  uniform vec3 uTop;
  uniform float uStarStrength;
  varying vec3 vDirection;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 dir = normalize(vDirection);
    // Elevation 0 at the horizon, 1 at zenith.
    float elevation = clamp(dir.y, 0.0, 1.0);
    vec3 color = mix(uHorizon, uTop, pow(elevation, 0.6));

    if (uStarStrength > 0.001) {
      // Project the upper hemisphere direction onto a sparse grid and light a
      // subset of cells as small star dots.
      vec2 grid = dir.xz / max(dir.y, 0.12) * 26.0;
      vec2 cell = floor(grid);
      float star = hash21(cell);
      if (star > 0.985) {
        vec2 local = fract(grid) - 0.5;
        float radius = 0.06 + (star - 0.985) * 4.0;
        float dotMask = smoothstep(radius, 0.0, length(local));
        float twinkle = 0.7 + 0.3 * hash21(cell + 7.1);
        color += vec3(0.95, 0.97, 1.0) * dotMask * twinkle * uStarStrength * smoothstep(0.02, 0.25, dir.y);
      }
    }
    gl_FragColor = vec4(color, 1.0);
  }
`;

export function createSkyDome(): SkyDome {
  const geometry = new THREE.SphereGeometry(SKY_DOME_RADIUS, 24, 16);
  const uniforms = {
    uHorizon: { value: new THREE.Color(0.72, 0.88, 0.98) },
    uTop: { value: new THREE.Color(0.42, 0.68, 0.92) },
    uStarStrength: { value: 0 },
    uTime: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -100;
  mesh.frustumCulled = false;
  return { mesh, material, uniforms };
}

/** Updates the dome palette from the shared day-night lighting curve. */
export function updateSkyDome(
  dome: SkyDome,
  lighting: DayNightLighting,
  timeSeconds: number,
): void {
  dome.uniforms.uHorizon.value.setRGB(
    lighting.skyHorizon[0],
    lighting.skyHorizon[1],
    lighting.skyHorizon[2],
  );
  dome.uniforms.uTop.value.setRGB(
    lighting.skyTop[0],
    lighting.skyTop[1],
    lighting.skyTop[2],
  );
  dome.uniforms.uStarStrength.value = lighting.starStrength;
  dome.uniforms.uTime.value = timeSeconds;
}

/** Keeps the dome centred on the camera so its gradient stays consistent. */
export function followSkyDome(dome: SkyDome, camera: THREE.Camera): void {
  dome.mesh.position.copy(camera.position);
}

export function disposeSkyDome(dome: SkyDome): void {
  dome.mesh.geometry.dispose();
  dome.material.dispose();
}
