import * as THREE from 'three';
import { renderConfig } from '#/config';
import { buildSurfaceMap } from '#/game';
import { applyShadowLight, computeShadowFrustum } from './shadow-frustum';

describe('static shadow frustum', () => {
  it('covers the whole island footprint plus caster height and margin', () => {
    const map = buildSurfaceMap();
    const frustum = computeShadowFrustum(map);
    const width = map.bounds.maxTX - map.bounds.minTX;
    const depth = map.bounds.maxTZ - map.bounds.minTZ;
    const halfDiagonal = Math.hypot(width, depth) / 2;
    // Independent check: every corner of the island plus the tallest caster at
    // the edge must fit inside the light-space box.
    const sweep =
      renderConfig.shadow.casterHeight + renderConfig.shadow.frustumMargin;
    expect(frustum.halfExtent).toBeCloseTo(halfDiagonal + sweep, 5);
    expect(frustum.centreX).toBeCloseTo(
      (map.bounds.minTX + map.bounds.maxTX) / 2,
      6,
    );
    expect(frustum.centreZ).toBeCloseTo(
      (map.bounds.minTZ + map.bounds.maxTZ) / 2,
      6,
    );
  });

  it('positions the light along the sun direction above the island centre', () => {
    const map = buildSurfaceMap();
    const frustum = computeShadowFrustum(map);
    const light = new THREE.DirectionalLight();
    applyShadowLight(light, frustum, [0, 1, 0]);
    expect(light.position.x).toBeCloseTo(frustum.centreX, 5);
    expect(light.position.y).toBeGreaterThan(0);
    expect(light.target.position.x).toBeCloseTo(frustum.centreX, 5);

    const camera = light.shadow.camera;
    expect(camera.right - camera.left).toBeCloseTo(frustum.halfExtent * 2, 5);
  });

  it('follows sun direction while keeping a fixed frustum size', () => {
    const map = buildSurfaceMap();
    const frustum = computeShadowFrustum(map);
    const light = new THREE.DirectionalLight();
    applyShadowLight(light, frustum, [1, 0.5, 0]);
    const leftAfterEast = light.shadow.camera.left;
    applyShadowLight(light, frustum, [-1, 0.5, 0]);
    expect(light.shadow.camera.left).toBe(leftAfterEast);
    expect(light.position.x).toBeLessThan(frustum.centreX);
  });
});
