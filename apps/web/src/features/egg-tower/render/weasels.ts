import { type Mesh, Transform } from 'ogl';
import type { GameState, WeaselState } from '../game';
import { addMesh } from './mesh';
import type { FarmWorld } from './world';

export interface WeaselView {
  group: Transform;
  body: Mesh;
  tail: Transform;
}

export interface WeaselPool {
  views: WeaselView[];
}

const MAX_WEASELS = 4;

function buildWeasel(world: FarmWorld): WeaselView {
  const { gl, geometries, materials } = world;
  const group = new Transform();
  group.visible = false;
  group.setParent(world.scene);

  const body = addMesh(gl, {
    parent: group,
    geometry: geometries.sphere,
    program: materials.weasel,
    position: [0, 0.16, 0],
    scale: [0.2, 0.18, 0.42],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.sphere,
    program: materials.weasel,
    position: [0, 0.22, 0.26],
    scale: [0.18, 0.17, 0.2],
  });
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: group,
      geometry: geometries.sphere,
      program: materials.weasel,
      position: [side * 0.08, 0.34, 0.24],
      scale: [0.07, 0.09, 0.05],
    });
    addMesh(gl, {
      parent: group,
      geometry: geometries.sphere,
      program: materials.barnWindow,
      position: [side * 0.06, 0.25, 0.35],
      scale: [0.035, 0.035, 0.035],
    });
  }
  const tail = new Transform();
  tail.position.set(0, 0.17, -0.2);
  tail.setParent(group);
  addMesh(gl, {
    parent: tail,
    geometry: geometries.sphere,
    program: materials.weaselTail,
    position: [0, 0, -0.34],
    scale: [0.14, 0.13, 0.72],
  });

  for (const x of [-0.1, 0.1]) {
    for (const z of [-0.12, 0.12]) {
      addMesh(gl, {
        parent: group,
        geometry: geometries.box,
        program: materials.weaselPaw,
        position: [x, 0.04, z],
        scale: [0.06, 0.08, 0.12],
      });
    }
  }
  return { group, body, tail };
}

export function createWeaselPool(world: FarmWorld): WeaselPool {
  return {
    views: Array.from({ length: MAX_WEASELS }, () => buildWeasel(world)),
  };
}

function syncWeasel(
  view: WeaselView,
  weasel: WeaselState,
  elapsed: number,
): void {
  view.group.visible = true;
  view.group.position.set(
    weasel.x,
    Math.abs(Math.sin(elapsed * 12 + weasel.id)) * 0.04,
    weasel.z,
  );
  view.group.rotation.y = weasel.facing;
  view.tail.rotation.y = Math.sin(elapsed * 9 + weasel.id) * 0.35;
}

export function syncWeasels(pool: WeaselPool, state: GameState): void {
  pool.views.forEach((view, index) => {
    const weasel = state.weasels[index];
    if (!weasel) {
      view.group.visible = false;
      return;
    }
    syncWeasel(view, weasel, state.elapsed);
  });
}
