import type * as THREE from 'three';

/**
 * One shared wind uniform set for instanced foliage (tree crowns). The value is
 * the elapsed simulation seconds, written once per frame by the scene; the
 * vertex shader offsets the crown by a small sway proportional to its height
 * above the instance origin, so the trunk roots stay planted and the tops wave
 * gently. No per-tree CPU work and no extra draw calls.
 */

export interface WindUniforms {
  uWindTime: { value: number };
  uWindStrength: { value: number };
}

export function createWindUniforms(): WindUniforms {
  return {
    uWindTime: { value: 0 },
    uWindStrength: { value: 0.06 },
  };
}

export function updateWindUniforms(
  wind: WindUniforms,
  elapsedSeconds: number,
): void {
  wind.uWindTime.value = elapsedSeconds;
}

/**
 * Patches a MeshToonMaterial with the wind vertex displacement. The sway is
 * computed in world space from the instance origin (`instanceMatrix` is applied
 * first by three's instancing chunk) so every tree waves with its own phase.
 */
export function applyWindSway(
  material: THREE.Material,
  wind: WindUniforms,
): void {
  const shaderMaterial = material as THREE.MeshToonMaterial & {
    userData: { eggTowerWind?: WindUniforms };
  };
  shaderMaterial.userData.eggTowerWind = wind;
  shaderMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = wind.uWindTime;
    shader.uniforms.uWindStrength = wind.uWindStrength;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uWindTime;
uniform float uWindStrength;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        // Local height above the crown centre drives the sway amount; the
        // instance origin phase makes neighbouring trees wave out of step.
        #ifdef USE_INSTANCING
          float windPhase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.61;
        #else
          float windPhase = 0.0;
        #endif
        float windLift = smoothstep(-0.9, 0.9, position.y);
        float windWave = sin(uWindTime * 1.6 + windPhase) * 0.65
          + sin(uWindTime * 2.7 + windPhase * 1.7) * 0.35;
        transformed.x += windWave * windLift * uWindStrength;
        transformed.z += cos(uWindTime * 1.6 + windPhase) * windLift * uWindStrength * 0.6;`,
      );
  };
  shaderMaterial.customProgramCacheKey = () => 'egg-tower-wind-v1';
}
