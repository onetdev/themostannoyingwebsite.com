import * as THREE from 'three';
import {
  createVehicleLights,
  syncVehicleLights,
  type VehicleLamp,
} from './vehicle-lights';

function makeLampPair() {
  const headDay = new THREE.MeshBasicMaterial();
  const tailDay = new THREE.MeshBasicMaterial();
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(), headDay);
  const tailMesh = new THREE.Mesh(new THREE.BoxGeometry(), tailDay);
  const lamps: VehicleLamp[] = [
    { mesh: headMesh, day: headDay, night: new THREE.MeshBasicMaterial() },
    { mesh: tailMesh, day: tailDay, night: new THREE.MeshBasicMaterial() },
  ];
  return { lamps, headMesh, tailMesh, headDay, tailDay };
}

describe('shared vehicle lights', () => {
  it('keeps lamps on their day materials and glows off in daylight', () => {
    const lights = createVehicleLights();
    const { lamps, headMesh, tailMesh, headDay, tailDay } = makeLampPair();

    const glow = syncVehicleLights(lights, lamps, 0);
    expect(glow).toBe(0);
    expect(headMesh.material).toBe(headDay);
    expect(tailMesh.material).toBe(tailDay);
    expect(lights.headGlow.opacity).toBe(0);
    expect(lights.tailGlow.opacity).toBe(0);
    expect(lights.beam.uniforms.uOpacity.value).toBe(0);
    expect(lights.tailBeam.opacity).toBe(0);
    expect(lights.headLit.transparent).toBe(false);
    expect(lights.headGlow.transparent).toBe(true);
    expect(lights.headGlow.blending).toBe(THREE.AdditiveBlending);
    expect(lights.headLit.userData.eggTowerOwned).toBe(true);
  });

  it('swaps lamps to the night materials and scales glows with nightness', () => {
    const lights = createVehicleLights();
    const { lamps, headMesh, tailMesh } = makeLampPair();

    expect(syncVehicleLights(lights, lamps, 0.5)).toBeCloseTo(0.5, 5);
    expect(headMesh.material).toBe(lamps[0]?.night);
    expect(tailMesh.material).toBe(lamps[1]?.night);
    const halfHead = lights.headGlow.opacity;
    const halfBeam = lights.beam.uniforms.uOpacity.value;
    expect(halfHead).toBeGreaterThan(0);
    expect(halfBeam).toBeGreaterThan(0);

    syncVehicleLights(lights, lamps, 1);
    expect(lights.headGlow.opacity).toBeGreaterThan(halfHead);
    expect(lights.beam.uniforms.uOpacity.value).toBeGreaterThan(halfBeam);
    // The beam is a shared additive shader material.
    expect(lights.beam).toBeInstanceOf(THREE.ShaderMaterial);
    expect(lights.beam.blending).toBe(THREE.AdditiveBlending);
    expect(lights.beam.depthWrite).toBe(false);
    // Nightness is clamped to 0..1 for the glow blend.
    syncVehicleLights(lights, lamps, 4);
    expect(lights.headGlow.opacity).toBeGreaterThan(0);
    expect(lights.headGlow.opacity).toBeLessThanOrEqual(0.4);

    // A barely-there nightness counts as off (day materials, no glows).
    expect(syncVehicleLights(lights, lamps, 0.02)).toBe(0);
    expect(headMesh.material).toBe(lamps[0]?.day);
    expect(lights.headGlow.opacity).toBeCloseTo(0, 5);
  });
});
