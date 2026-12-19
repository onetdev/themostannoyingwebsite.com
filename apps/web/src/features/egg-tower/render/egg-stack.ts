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
  layout: EggStackLayout;
}

export interface EggStackOptions {
  parent: Transform;
  sphere: Sphere;
  rawProgram: Program;
  cookedProgram: Program;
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
  return { parent: container, items, rawProgram, cookedProgram, layout };
}

export function updateEggStack(
  stack: EggStack,
  count: number,
  useCooked = false,
) {
  const visible = Math.min(Math.max(0, Math.floor(count)), stack.items.length);
  stack.items.forEach((mesh, index) => {
    mesh.visible = index < visible;
    if (index < visible) {
      mesh.program = useCooked ? stack.cookedProgram : stack.rawProgram;
      mesh.position.set(...getEggSlotPosition(stack.layout, index));
    }
  });
}
