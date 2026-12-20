import * as THREE from 'three';
import { type EggStackLayout, getEggSlotPosition } from './egg-stack-layout';

export type { EggStackLayout };

export interface EggStack {
  parent: THREE.Group;
  items: THREE.Mesh[];
  rawProgram: THREE.Material;
  cookedProgram: THREE.Material;
  rottenProgram: THREE.Material;
  layout: EggStackLayout;
}

export interface EggStackOptions {
  parent: THREE.Group;
  sphere: THREE.BufferGeometry;
  rawProgram: THREE.Material;
  cookedProgram: THREE.Material;
  rottenProgram?: THREE.Material;
  offset: [number, number, number];
  maxVisible: number;
  /** `tower` stacks eggs straight up; `grid` spreads them in two columns. */
  layout?: EggStackLayout;
}

export function createEggStack(
  _gl: unknown,
  {
    parent,
    sphere,
    rawProgram,
    cookedProgram,
    rottenProgram,
    offset,
    maxVisible,
    layout = 'grid',
  }: EggStackOptions,
): EggStack {
  const container = new THREE.Group();
  container.position.set(...offset);
  container.userData.eggTowerKeep = true;
  container.userData.eggTowerGlbExclude = true;
  parent.add(container);
  const items: THREE.Mesh[] = [];
  for (let i = 0; i < maxVisible; i += 1) {
    const mesh = new THREE.Mesh(sphere, rawProgram);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.scale.set(0.3, 0.4, 0.3);
    mesh.visible = false;
    container.add(mesh);
    items.push(mesh);
  }
  return {
    parent: container,
    items,
    rawProgram,
    cookedProgram,
    rottenProgram: rottenProgram ?? rawProgram,
    layout,
  };
}

export function updateEggStack(
  stack: EggStack,
  count: number,
  useCooked = false,
  rottenCount = 0,
) {
  const visible = Math.min(Math.max(0, Math.floor(count)), stack.items.length);
  const visibleRotten = Math.min(
    Math.max(0, Math.floor(rottenCount)),
    stack.items.length - visible,
  );
  stack.items.forEach((mesh, index) => {
    const isFresh = index < visible;
    const isRotten = index >= visible && index < visible + visibleRotten;
    mesh.visible = isFresh || isRotten;
    if (isFresh) {
      mesh.material = useCooked ? stack.cookedProgram : stack.rawProgram;
      mesh.position.set(...getEggSlotPosition(stack.layout, index));
    } else if (isRotten) {
      mesh.material = stack.rottenProgram;
      mesh.position.set(...getEggSlotPosition(stack.layout, index));
    }
  });
}
