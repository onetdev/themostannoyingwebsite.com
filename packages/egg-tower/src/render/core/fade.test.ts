import * as THREE from 'three';
import { customersConfig, renderConfig } from '#/config';
import { getCustomerTravelPoints, getQueueSlot } from '#/game/layout/positions';
import {
  createGroupOpacityFader,
  getCustomerFadeOpacity,
  getFadeScale,
} from './fade';

describe('actor fade-in and fade-out', () => {
  it('fades customers in from spawn and out at the exit on the pavement', () => {
    const seed = 0x5eed1234;
    const { spawn, exit } = getCustomerTravelPoints(seed);

    // Standing right at spawn: invisible, then becomes fully opaque on entry.
    expect(getCustomerFadeOpacity({ ...spawn, phase: 'walking' }, seed)).toBe(
      0,
    );
    const halfwayIn = {
      x: spawn.x + renderConfig.customers.fadeDistance / 2,
      z: spawn.z,
      phase: 'walking' as const,
    };
    expect(getCustomerFadeOpacity(halfwayIn, seed)).toBeCloseTo(0.5, 3);

    // Queue positions are well past the fade-in band and fully opaque.
    const slot = getQueueSlot(0);
    expect(getCustomerFadeOpacity({ ...slot, phase: 'waiting' }, seed)).toBe(1);
    expect(getCustomerFadeOpacity({ ...slot, phase: 'leaving' }, seed)).toBe(1);

    // Leaving customer reaches zero alpha at exit; just before sim removal it
    // is already barely visible (no pop out of existence).
    expect(getCustomerFadeOpacity({ ...exit, phase: 'leaving' }, seed)).toBe(0);
    const nearExit = {
      x: exit.x - customersConfig.arriveDistance,
      z: exit.z,
      phase: 'leaving' as const,
    };
    expect(getCustomerFadeOpacity(nearExit, seed)).toBeLessThan(0.05);
  });

  it('fades meshes with per-owner material clones without touching shared materials', () => {
    const shared = new THREE.MeshToonMaterial({ color: 0xc9483f });
    const group = new THREE.Group();
    const meshA = new THREE.Mesh(new THREE.BoxGeometry(), shared);
    const meshB = new THREE.Mesh(new THREE.BoxGeometry(), shared);
    meshA.castShadow = true;
    meshB.castShadow = true;
    group.add(meshA, meshB);
    const fader = createGroupOpacityFader();

    fader(group, 0.4);
    expect(shared.opacity).toBe(1);
    expect(shared.transparent).toBe(false);
    expect(meshA.material).toBe(meshB.material);
    expect(meshA.material).not.toBe(shared);
    const clone = meshA.material as THREE.MeshToonMaterial;
    expect(clone.transparent).toBe(true);
    expect(clone.opacity).toBeCloseTo(0.4, 5);
    expect(clone.userData.eggTowerOwned).toBe(true);
    // Real shadows stay enabled at every alpha: the sync sites scale the model
    // with getFadeScale so the shadow map grows in continuously.
    expect(meshA.castShadow).toBe(true);

    // Re-applying at full opacity reuses the same clone.
    fader(group, 1);
    expect(meshA.material).toBe(clone);
    expect(clone.opacity).toBe(1);
  });

  it('eases the fade scale so real shadows grow in without a handoff', () => {
    // Invisible actor: model (and its shadow map) collapses to nothing.
    expect(getFadeScale(0)).toBe(0);
    expect(getFadeScale(-1)).toBe(0);
    expect(getFadeScale(0.5)).toBeCloseTo(0.5, 5);
    // Fully faded in: scale is exactly 1 so the shadow is unperturbed.
    expect(getFadeScale(1)).toBe(1);
    expect(getFadeScale(2)).toBe(1);
    // Eased and monotonic between the endpoints.
    let previous = getFadeScale(0);
    for (let alpha = 0.05; alpha < 1; alpha += 0.05) {
      const next = getFadeScale(alpha);
      expect(next).toBeGreaterThan(previous);
      previous = next;
    }
  });
});
