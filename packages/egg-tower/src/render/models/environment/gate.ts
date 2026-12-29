import * as THREE from 'three';
import { FARM_LAYOUT } from '#/game/layout/positions';
import { addMesh } from '#/render/core/mesh';
import type { FarmWorld } from '#/render/core/world';

export interface GateLeaves {
  left: THREE.Group;
  right: THREE.Group;
}

export function addGate(world: FarmWorld): GateLeaves {
  const { gl, scene, geometries, materials } = world;
  const { gate } = FARM_LAYOUT;
  const leaves: GateLeaves = {
    left: new THREE.Group(),
    right: new THREE.Group(),
  };
  leaves.left.position.set(gate.x - gate.width / 2, 0, gate.z);
  leaves.right.position.set(gate.x + gate.width / 2, 0, gate.z);
  scene.add(leaves.left, leaves.right);
  const leafWidth = gate.width / 2 - 0.08;
  for (const [leaf, direction] of [
    [leaves.left, 1],
    [leaves.right, -1],
  ] as const) {
    const centerX = (leafWidth / 2) * direction;
    addMesh(gl, {
      parent: leaf,
      geometry: geometries.box,
      program: materials.gate,
      position: [centerX, 0.5, 0],
      scale: [leafWidth, 1.0, 0.16],
    });
    addMesh(gl, {
      parent: leaf,
      geometry: geometries.box,
      program: materials.gate,
      position: [centerX, 0.8, 0],
      scale: [leafWidth, 0.12, 0.2],
    });
    addMesh(gl, {
      parent: leaf,
      geometry: geometries.box,
      program: materials.gate,
      position: [centerX, 0.25, 0],
      scale: [leafWidth, 0.12, 0.2],
    });
    // Diagonal brace for the plank-gate look.
    const brace = addMesh(gl, {
      parent: leaf,
      geometry: geometries.box,
      program: materials.gate,
      position: [centerX, 0.52, 0.02],
      scale: [leafWidth * 0.95, 0.09, 0.06],
    });
    brace.rotation.z = direction * 0.46;
  }
  for (const edge of [-1, 1]) {
    addMesh(gl, {
      parent: scene,
      geometry: geometries.box,
      program: materials.fenceDark,
      position: [gate.x + edge * (gate.width / 2 + 0.05), 0.7, gate.z],
      scale: [0.26, 1.4, 0.26],
    });
  }
  return leaves;
}
