import * as THREE from 'three';
import type { GameState } from '../game';
import { BILLBOARD_PITCH } from './camera';
import { createLabelCanvas, createSpriteMesh, drawPill } from './draw-sprite';
import { animateFigure, createFigure, type FigureRig } from './figures';
import type { ColorKey, Materials } from './materials';
import { addMesh } from './mesh';
import { createCanvasSprite, refreshCanvasSprite } from './textures';
import type { FarmWorld } from './world';

export interface CustomerView {
  group: THREE.Group;
  rig: FigureRig;
  body: THREE.Mesh;
  star: THREE.Group;
  servedMark: THREE.Group;
  angryMark: THREE.Group;
  orderBubble: THREE.Mesh;
  orderSprite: ReturnType<typeof createCanvasSprite>;
  orderLabel: ReturnType<typeof createLabelCanvas>;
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

const HAT_STYLES = ['none', 'straw', 'cap', 'bandana'] as const;
const PANTS_KEYS: readonly ColorKey[] = [
  'customerHair',
  'workerOveralls',
  'workerShoe',
  'treeTrunk',
];

export function createCustomerPool(world: FarmWorld): CustomerPool {
  const { gl, scene, geometries, materials } = world;
  const views: CustomerView[] = [];

  for (let index = 0; index < MAX_RENDERED_CUSTOMERS; index += 1) {
    const group = new THREE.Group();
    scene.add(group);
    group.visible = false;

    const rig = createFigure(world, {
      shirt: materials.customerShirt0,
      pants: materials[PANTS_KEYS[index % PANTS_KEYS.length] ?? 'customerHair'],
      skin: materials.customerSkin,
      hair: materials.customerHair,
      hat:
        HAT_STYLES[index % HAT_STYLES.length] === 'none'
          ? null
          : (HAT_STYLES[index % HAT_STYLES.length] as
              | 'straw'
              | 'cap'
              | 'bandana'),
      hatColor: materials.customerHair,
    });
    rig.root.parent?.remove(rig.root);
    group.add(rig.root);
    rig.root.position.set(0, 0, 0);
    const body = rig.torso;

    const star = new THREE.Group();
    star.position.set(0, 2.05, 0);
    group.add(star);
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
    const servedMark = new THREE.Group();
    servedMark.position.set(0, 2.15, 0);
    group.add(servedMark);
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
    const angryMark = new THREE.Group();
    angryMark.position.set(0, 2.05, 0);
    group.add(angryMark);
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

    // Order bubbles are scene-level billboards so they always face the follow
    // camera regardless of which way the customer is rotated.
    const orderLabel = createLabelCanvas(256, 64);
    const orderSprite = createCanvasSprite(gl, orderLabel.canvas);
    const orderBubble = createSpriteMesh(gl, orderSprite);
    orderBubble.position.set(0, 2.55, 0);
    orderBubble.rotation.set(BILLBOARD_PITCH, 0, 0);
    orderBubble.visible = false;
    scene.add(orderBubble);
    views.push({
      group,
      rig,
      body,
      star,
      servedMark,
      angryMark,
      orderBubble,
      orderSprite,
      orderLabel,
    });
  }

  return { views };
}

function animateWalk(view: CustomerView, elapsed: number, isMoving: boolean) {
  animateFigure(view.rig, elapsed * 9, isMoving, 0.48);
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
      view.orderBubble.visible = false;
      return;
    }
    view.group.visible = true;
    view.group.position.set(customer.x, 0, customer.z);
    view.group.rotation.y = customer.facing;
    view.body.material =
      materials[
        SHIRT_KEYS[customer.colorIndex % SHIRT_KEYS.length] ?? 'customerShirt0'
      ];
    const isLeaving = customer.phase === 'leaving';
    const pendingOrder = customer.order
      .filter((line) => line.remaining > 0)
      .map((line) => `${line.product}:${line.remaining}`)
      .join(',');
    view.orderBubble.visible = !isLeaving && pendingOrder.length > 0;
    if (view.orderBubble.visible) {
      const label = pendingOrder
        .split(',')
        .map((entry) => {
          const [product, count] = entry.split(':');
          return `${count}× ${product}`;
        })
        .join(' · ');
      refreshCanvasSprite(
        view.orderSprite,
        () =>
          drawPill(view.orderLabel, {
            text: label,
            background: '#fff7e0',
            foreground: '#3b2a24',
            fontSize: 26,
            padX: 18,
            padY: 10,
          }),
        label,
      );
      view.orderBubble.scale.set(1.35, 0.3375, 1);
      // Stagger bubble heights by queue position so adjacent customers do not
      // hide each other's orders.
      view.orderBubble.position.set(
        customer.x + 0.35,
        2.45 + (index % 2) * 0.42 + Math.sin(state.elapsed * 3 + index) * 0.03,
        customer.z,
      );
      view.orderBubble.rotation.set(BILLBOARD_PITCH, 0, 0);
    }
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

function headerBob(mark: THREE.Group, elapsed: number) {
  mark.position.y = 2.05 + Math.sin(elapsed * 5) * 0.08;
}
