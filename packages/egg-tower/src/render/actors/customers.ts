import * as THREE from 'three';
import { customersConfig } from '#/config';
import type { GameState } from '#/game';
import { registerBillboard } from '#/render/camera/camera-state';
import { createLabelCanvas, createSpriteMesh } from '#/render/core/draw-sprite';
import {
  createGroupOpacityFader,
  createShadowBlob,
  type GroupOpacityFader,
  getCustomerFadeOpacity,
  type ShadowBlob,
} from '#/render/core/fade';
import { addMesh } from '#/render/core/mesh';
import {
  createCanvasSprite,
  refreshCanvasSprite,
} from '#/render/core/textures';
import type { FarmWorld } from '#/render/core/world';
import {
  animateFigure,
  createFigureRig,
  type FigureRig,
} from '#/render/models/figures';
import {
  drawOrderBubble,
  getOrderBubbleItems,
  getOrderBubbleKey,
  ORDER_BUBBLE_HEIGHT,
  ORDER_BUBBLE_PIXEL_SCALE,
  ORDER_BUBBLE_WIDTH,
} from './order-bubble';

export interface CustomerView {
  group: THREE.Group;
  rig: FigureRig;
  star: THREE.Group;
  servedMark: THREE.Group;
  angryMark: THREE.Group;
  orderBubble: THREE.Mesh;
  orderSprite: ReturnType<typeof createCanvasSprite>;
  orderLabel: ReturnType<typeof createLabelCanvas>;
  fader: GroupOpacityFader;
  shadowBlob: ShadowBlob;
}

export interface CustomerPool {
  views: CustomerView[];
}

export function createCustomerPool(world: FarmWorld): CustomerPool {
  const { gl, scene, geometries, materials } = world;
  const views: CustomerView[] = [];

  for (let index = 0; index < customersConfig.maxRendered; index += 1) {
    const group = new THREE.Group();
    scene.add(group);
    group.visible = false;

    // Customers are authored GLB variants (`customer-l1..l4`); the runtime
    // root holds a placeholder rig until the matching color variant mounts.
    const rig = createFigureRig(group);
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
    const orderLabel = createLabelCanvas(
      ORDER_BUBBLE_WIDTH,
      ORDER_BUBBLE_HEIGHT,
    );
    const orderSprite = createCanvasSprite(gl, orderLabel.canvas);
    const orderBubble = createSpriteMesh(gl, orderSprite);
    orderBubble.position.set(0, 2.55, 0);
    registerBillboard(orderBubble);
    orderBubble.visible = false;
    scene.add(orderBubble);
    views.push({
      group,
      rig,
      star,
      servedMark,
      angryMark,
      orderBubble,
      orderSprite,
      orderLabel,
      fader: createGroupOpacityFader(),
      shadowBlob: createShadowBlob(group, 1.1, 1.1),
    });
  }

  return { views };
}

function animateWalk(view: CustomerView, elapsed: number, isMoving: boolean) {
  animateFigure(view.rig, elapsed * 9, isMoving, 0.48);
}

export function syncCustomers(pool: CustomerPool, state: GameState) {
  const { views } = pool;
  views.forEach((view, index) => {
    const customer = state.market.customers[index];
    if (!customer) {
      view.group.visible = false;
      view.orderBubble.visible = false;
      return;
    }
    const alpha = getCustomerFadeOpacity(customer, state.islandSeed);
    view.group.visible = alpha > 0;
    view.fader(view.group, alpha);
    view.shadowBlob.setOpacity(alpha);
    view.group.position.set(customer.x, 0, customer.z);
    view.group.rotation.y = customer.facing;
    const isLeaving = customer.phase === 'leaving';
    const isWaiting = customer.phase === 'waiting';
    const patienceRatio = isWaiting
      ? Math.min(1, Math.max(0, 1 - customer.anger))
      : 0;
    const items = getOrderBubbleItems(customer.order);
    view.orderBubble.visible = !isLeaving && items.length > 0 && alpha > 0;
    view.orderSprite.material.opacity = alpha;
    if (view.orderBubble.visible) {
      refreshCanvasSprite(
        view.orderSprite,
        () => drawOrderBubble(view.orderLabel, items, patienceRatio),
        getOrderBubbleKey(items, patienceRatio),
      );
      const scale = ORDER_BUBBLE_PIXEL_SCALE;
      view.orderBubble.scale.set(
        ORDER_BUBBLE_WIDTH * scale,
        ORDER_BUBBLE_HEIGHT * scale,
        1,
      );
      // Stagger bubble heights by queue position so adjacent customers do not
      // hide each other's orders.
      view.orderBubble.position.set(
        customer.x + 0.35,
        2.45 + (index % 2) * 0.42 + Math.sin(state.elapsed * 3 + index) * 0.03,
        customer.z,
      );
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
