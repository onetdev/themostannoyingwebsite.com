import * as THREE from 'three';
import { applyWindSway, createWindUniforms, updateWindUniforms } from './wind';

describe('wind sway uniforms', () => {
  it('starts with a time of 0 and a small strength', () => {
    const wind = createWindUniforms();
    expect(wind.uWindTime.value).toBe(0);
    expect(wind.uWindStrength.value).toBeGreaterThan(0);
    expect(wind.uWindStrength.value).toBeLessThan(0.2);
  });

  it('advances the shared time uniform', () => {
    const wind = createWindUniforms();
    updateWindUniforms(wind, 4.5);
    expect(wind.uWindTime.value).toBe(4.5);
  });

  it('patches a toon material with a wind shader and cache key', () => {
    const wind = createWindUniforms();
    const material = new THREE.MeshToonMaterial({ color: '#79a64b' });
    const before = material.onBeforeCompile;
    applyWindSway(material, wind);
    expect(material.onBeforeCompile).not.toBe(before);
    expect(material.customProgramCacheKey()).toBe('egg-tower-wind-v1');

    // Simulate three's compile call to make sure the injected uniforms exist.
    const shader = {
      uniforms: {} as Record<string, { value: unknown }>,
      vertexShader:
        '#include <common>\nvoid main(){\n#include <begin_vertex>\n}',
      fragmentShader: '',
    };
    material.onBeforeCompile(
      shader as unknown as THREE.WebGLProgramParametersWithUniforms,
      {} as unknown as THREE.WebGLRenderer,
    );
    expect(shader.uniforms.uWindTime).toBe(wind.uWindTime);
    expect(shader.uniforms.uWindStrength).toBe(wind.uWindStrength);
    expect(shader.vertexShader).toContain('uWindStrength');
    expect(shader.vertexShader).toContain('instanceMatrix');
  });
});
