import {
  Mesh,
  type OGLRenderingContext,
  type Program,
  type Sphere,
  Transform,
} from 'ogl';
import { type EggStackLayout, getEggSlotPosition } from './egg-stack-layout';

export type { EggStackLayout };

export interface EggStack {
  parent: Transform;
  items: Mesh[];
  rawProgram: Program;
  cookedProgram: Program;
  rottenProgram: Program;
  layout: EggStackLayout;
}

export interface EggStackOptions {
  parent: Transform;
  sphere: Sphere;
  rawProgram: Program;
  cookedProgram: Program;
  rottenProgram?: Program;
  offset: [number, number, number];
  maxVisible: number;
  /** `tower` stacks eggs straight up; `grid` spreads them in two columns. */
  layout?: EggStackLayout;
}

export function createEggStack(
  gl: OGLRenderingContext,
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
  const container = new Transform();
  container.position.set(...offset);
  container.setParent(parent);
  const items: Mesh[] = [];
  for (let i = 0; i < maxVisible; i += 1) {
    const mesh = new Mesh(gl, { geometry: sphere, program: rawProgram });
    mesh.scale.set(0.3, 0.4, 0.3);
    mesh.visible = false;
    mesh.setParent(container);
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
      mesh.program = useCooked ? stack.cookedProgram : stack.rawProgram;
      mesh.position.set(...getEggSlotPosition(stack.layout, index));
    } else if (isRotten) {
      mesh.program = stack.rottenProgram;
      mesh.position.set(...getEggSlotPosition(stack.layout, index));
    }
  });
}
