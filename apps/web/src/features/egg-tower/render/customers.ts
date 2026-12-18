import { type Mesh, Transform } from 'ogl';
import type { GameState } from '../game';
import type { ColorKey, Materials } from './materials';
import { addMesh } from './mesh';
import type { FarmWorld } from './world';

export interface CustomerView {
  group: Transform;
  body: Mesh;
  star: Transform;
  servedMark: Transform;
  angryMark: Transform;
  legs: Mesh[];
}

export interface CustomerPool {
  views: CustomerView[];
}

export const MAX_RENDERED_CUSTOMERS = 16;

const SHIRT_KEYS: readonly ColorKey[] = [
  'customerShirt0',
  'customerShirt1',
  'customerShirt2',
  'customerShirt3',
];

export function createCustomerPool(world: FarmWorld): CustomerPool {
  const { gl, scene, geometries, materials } = world;
  const views: CustomerView[] = [];

  for (let index = 0; index < MAX_RENDERED_CUSTOMERS; index += 1) {
    const group = new Transform();
    group.setParent(scene);
    group.visible = false;

    const body = addMesh(gl, {
      parent: group,
      geometry: geometries.cylinder,
      program: materials.customerShirt0,
      position: [0, 0.65, 0],
      scale: [0.55, 1, 0.55],
    });
    addMesh(gl, {
      parent: group,
      geometry: geometries.sphere,
      program: materials.customerSkin,
      position: [0, 1.2, 0],
      scale: [0.42, 0.42, 0.42],
    });
    addMesh(gl, {
      parent: group,
      geometry: geometries.sphere,
      program: materials.customerHair,
      position: [0, 1.35, -0.07],
      scale: [0.43, 0.25, 0.43],
    });

    const legs: Mesh[] = [];
    for (const offsetX of [-0.16, 0.16]) {
      legs.push(
        addMesh(gl, {
          parent: group,
          geometry: geometries.box,
          program: materials.customerHair,
          position: [offsetX, 0.16, 0],
          scale: [0.18, 0.32, 0.2],
        }),
      );
    }

    const star = new Transform();
    star.position.set(0, 2.05, 0);
    star.setParent(group);
    for (const angle of [0, Math.PI / 4]) {
      addMesh(gl, {
        parent: star,
        geometry: geometries.box,
        program: materials.star,
        position: [0, 0, 0],
        scale: [0.42, 0.08, 0.12],
        rotationY: angle,
      });
      addMesh(gl, {
        parent: star,
        geometry: geometries.box,
        program: materials.star,
        position: [0, 0, 0],
        scale: [0.12, 0.08, 0.42],
        rotationY: angle,
      });
    }
    star.visible = false;

    // Served customers leave with a gold coin above their head.
    const servedMark = new Transform();
    servedMark.position.set(0, 2.15, 0);
    servedMark.setParent(group);
    const coin = addMesh(gl, {
      parent: servedMark,
      geometry: geometries.cylinder,
      program: materials.star,
      position: [0, 0, 0],
      scale: [0.34, 0.07, 0.34],
    });
    coin.rotation.x = Math.PI / 2;
    servedMark.visible = false;

    // Angry customers leave with a red exclamation mark above their head.
    const angryMark = new Transform();
    angryMark.position.set(0, 2.05, 0);
    angryMark.setParent(group);
    addMesh(gl, {
      parent: angryMark,
      geometry: geometries.box,
      program: materials.angry,
      position: [0, 0.14, 0],
      scale: [0.13, 0.4, 0.13],
    });
    addMesh(gl, {
      parent: angryMark,
      geometry: geometries.box,
      program: materials.angry,
      position: [0, -0.19, 0],
      scale: [0.13, 0.13, 0.13],
    });
    angryMark.visible = false;

    views.push({ group, body, star, servedMark, angryMark, legs });
  }

  return { views };
}

function animateWalk(view: CustomerView, elapsed: number, isMoving: boolean) {
  const swing = isMoving ? Math.sin(elapsed * 9) * 0.12 : 0;
  const [left, right] = view.legs;
  if (left) {
    left.position.y = 0.16 + swing;
  }
  if (right) {
    right.position.y = 0.16 - swing;
  }
}

export function syncCustomers(
  pool: CustomerPool,
  state: GameState,
  materials: Materials,
) {
  const { views } = pool;
  views.forEach((view, index) => {
    const customer = state.market.customers[index];
    if (!customer) {
      view.group.visible = false;
      return;
    }
    view.group.visible = true;
    view.group.position.set(customer.x, 0, customer.z);
    view.group.rotation.y = customer.facing;
    view.body.program =
      materials[
        SHIRT_KEYS[customer.colorIndex % SHIRT_KEYS.length] ?? 'customerShirt0'
      ];
    const isLeaving = customer.phase === 'leaving';
    view.star.visible = customer.isStar && !isLeaving;
    view.star.rotation.y = state.elapsed * 2.4;
    view.servedMark.visible = isLeaving && customer.leaveReason === 'served';
    view.servedMark.rotation.y = state.elapsed * 3;
    headerBob(view.servedMark, state.elapsed);
    view.angryMark.visible = isLeaving && customer.leaveReason === 'angry';
    headerBob(view.angryMark, state.elapsed + 0.4);
    if (view.angryMark.visible) {
      view.angryMark.rotation.y = Math.sin(state.elapsed * 10) * 0.35;
    }
    animateWalk(view, state.elapsed, customer.phase !== 'waiting');
  });
}

function headerBob(mark: Transform, elapsed: number) {
  mark.position.y = 2.05 + Math.sin(elapsed * 5) * 0.08;
}
