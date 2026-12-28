import { formatCurrency } from '@maw/utils/formatter';
import * as THREE from 'three';
import type { SaleEvent, TruckSoldEvent } from '#/game';
import { registerBillboard } from '#/render/camera/camera-state';
import {
  createLabelCanvas,
  createSpriteMesh,
  drawPill,
} from '#/render/core/draw-sprite';
import {
  createCanvasSprite,
  refreshCanvasSprite,
} from '#/render/core/textures';
import type { FarmWorld } from '#/render/core/world';

interface WalletPopup {
  root: THREE.Group;
  mesh: THREE.Mesh;
  sprite: ReturnType<typeof createCanvasSprite>;
  label: ReturnType<typeof createLabelCanvas>;
  start: number;
  active: boolean;
}

interface GarnishPopup {
  root: THREE.Group;
  mesh: THREE.Mesh;
  sprite: ReturnType<typeof createCanvasSprite>;
  label: ReturnType<typeof createLabelCanvas>;
  start: number;
  active: boolean;
}

export interface SalePopups {
  wallet: WalletPopup[];
  garnish: GarnishPopup[];
}

const WALLET_POPUP_COUNT = 8;
const GARNISH_POPUP_COUNT = 8;
const POPUP_DURATION = 1.7;
const POPUP_RISE = 1.15;
const LABEL_WIDTH = 360;
const LABEL_HEIGHT = 96;
const LABEL_SCALE = 0.006;
const POPUP_OFFSET_X = 0.55;

function formatDollar(value: number): string {
  const rounded = Math.abs(value) < 0.005 ? 0 : value;
  return formatCurrency(rounded, 'USD', 'en-US');
}

function createWalletPopup(world: FarmWorld): WalletPopup {
  const { gl, scene } = world;
  const label = createLabelCanvas(LABEL_WIDTH, LABEL_HEIGHT);
  const sprite = createCanvasSprite(gl, label.canvas);
  const mesh = createSpriteMesh(gl, sprite);
  registerBillboard(mesh);
  scene.add(mesh);
  const root = new THREE.Group();
  scene.add(root);
  return {
    root,
    mesh,
    sprite,
    label,
    start: -1,
    active: false,
  };
}

function createGarnishPopup(world: FarmWorld): GarnishPopup {
  const { gl, scene } = world;
  const label = createLabelCanvas(LABEL_WIDTH, LABEL_HEIGHT);
  const sprite = createCanvasSprite(gl, label.canvas);
  const mesh = createSpriteMesh(gl, sprite);
  registerBillboard(mesh);
  scene.add(mesh);
  const root = new THREE.Group();
  scene.add(root);
  return {
    root,
    mesh,
    sprite,
    label,
    start: -1,
    active: false,
  };
}

export function createSalePopups(world: FarmWorld): SalePopups {
  const wallet = Array.from({ length: WALLET_POPUP_COUNT }, () =>
    createWalletPopup(world),
  );
  const garnish = Array.from({ length: GARNISH_POPUP_COUNT }, () =>
    createGarnishPopup(world),
  );
  return { wallet, garnish };
}

function nextWallet(popups: WalletPopup[]): WalletPopup | null {
  return (
    popups.find((popup) => !popup.active) ??
    popups.reduce<WalletPopup | null>(
      (oldest, popup) =>
        !oldest || popup.start < oldest.start ? popup : oldest,
      null,
    )
  );
}

function nextGarnish(popups: GarnishPopup[]): GarnishPopup | null {
  return (
    popups.find((popup) => !popup.active) ??
    popups.reduce<GarnishPopup | null>(
      (oldest, popup) =>
        !oldest || popup.start < oldest.start ? popup : oldest,
      null,
    )
  );
}

function positionPopup(
  popup: { root: THREE.Group; mesh: THREE.Mesh },
  {
    offsetX,
    y,
    visibility,
    billboardYaw,
  }: {
    offsetX: number;
    y: number;
    visibility: number;
    billboardYaw: number;
  },
) {
  const scale = LABEL_SCALE * visibility;
  popup.mesh.position.set(
    popup.root.position.x + offsetX,
    y,
    popup.root.position.z - 0.2,
  );
  popup.mesh.scale.set(LABEL_WIDTH * scale, LABEL_HEIGHT * scale, 1);
  void billboardYaw;
}

export function spawnSalePopups(
  popups: SalePopups,
  events: readonly { type: string }[],
  elapsed: number,
  billboardYaw: number,
): void {
  for (const event of events) {
    if (event.type !== 'sale' && event.type !== 'truck-sold') {
      continue;
    }
    const sale = event as SaleEvent | TruckSoldEvent;
    const wallet = nextWallet(popups.wallet);
    if (wallet) {
      const walletText = `+${formatDollar(sale.wallet)}`;
      refreshCanvasSprite(
        wallet.sprite,
        () =>
          drawPill(wallet.label, {
            text: walletText,
            background: 'rgba(22, 101, 52, 0.92)',
            foreground: '#f0fdf4',
          }),
        walletText,
      );
      wallet.active = true;
      wallet.start = elapsed;
      wallet.root.position.set(sale.x, 1.5, sale.z);
      positionPopup(wallet, {
        offsetX: POPUP_OFFSET_X,
        y: 2.08,
        visibility: 1,
        billboardYaw,
      });
    }
    if (sale.garnish > 0) {
      const garnish = nextGarnish(popups.garnish);
      if (garnish) {
        const garnishText = `-${formatDollar(sale.garnish)}`;
        refreshCanvasSprite(
          garnish.sprite,
          () =>
            drawPill(garnish.label, {
              text: garnishText,
              background: 'rgba(153, 27, 27, 0.92)',
              foreground: '#fef2f2',
            }),
          garnishText,
        );
        garnish.active = true;
        garnish.start = elapsed;
        garnish.root.position.set(sale.x, 1.5, sale.z);
        positionPopup(garnish, {
          offsetX: -POPUP_OFFSET_X,
          y: 2.08,
          visibility: 1,
          billboardYaw,
        });
      }
    }
  }
}

function animateWallet(
  popup: WalletPopup,
  elapsed: number,
  billboardYaw: number,
): boolean {
  if (!popup.active) {
    popup.mesh.visible = false;
    return false;
  }
  const t = (elapsed - popup.start) / POPUP_DURATION;
  if (t >= 1) {
    popup.active = false;
    popup.mesh.visible = false;
    return false;
  }
  const opacity = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
  const y = popup.root.position.y + t * POPUP_RISE;
  popup.mesh.visible = true;
  positionPopup(popup, {
    offsetX: POPUP_OFFSET_X,
    y,
    visibility: opacity,
    billboardYaw,
  });
  return true;
}

function animateGarnish(
  popup: GarnishPopup,
  elapsed: number,
  billboardYaw: number,
): boolean {
  if (!popup.active) {
    popup.mesh.visible = false;
    return false;
  }
  const t = (elapsed - popup.start) / POPUP_DURATION;
  if (t >= 1) {
    popup.active = false;
    popup.mesh.visible = false;
    return false;
  }
  const opacity = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
  const y = popup.root.position.y + t * POPUP_RISE;
  popup.mesh.visible = true;
  positionPopup(popup, {
    offsetX: -POPUP_OFFSET_X,
    y,
    visibility: opacity,
    billboardYaw,
  });
  return true;
}

export function updateSalePopups(
  popups: SalePopups,
  elapsed: number,
  billboardYaw: number,
): void {
  for (const popup of popups.wallet) {
    animateWallet(popup, elapsed, billboardYaw);
  }
  for (const popup of popups.garnish) {
    animateGarnish(popup, elapsed, billboardYaw);
  }
}
