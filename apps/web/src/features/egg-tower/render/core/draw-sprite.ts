import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';
import * as THREE from 'three';
import { SPRITE_POSITIONS, SPRITE_UVS } from './sprite-geometry';
import type { CanvasSprite } from './textures';

const SPRITE_GEOMETRY = new THREE.BufferGeometry();
SPRITE_GEOMETRY.setAttribute(
  'position',
  new THREE.Float32BufferAttribute(SPRITE_POSITIONS, 3),
);
SPRITE_GEOMETRY.setAttribute(
  'uv',
  new THREE.Float32BufferAttribute(SPRITE_UVS, 2),
);
SPRITE_GEOMETRY.setIndex([0, 1, 2, 0, 2, 3]);

export interface LabelCanvas {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

export interface LabelCanvasOptions {
  /** Optional skips label drawing when rendering models outside the DOM. */
  requireContext?: boolean;
}

export function createLabelCanvas(
  width: number,
  height: number,
  options: LabelCanvasOptions = {},
): LabelCanvas {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx && options.requireContext !== false) {
    throw new Error('2D canvas is unavailable');
  }
  return {
    canvas,
    ctx: ctx as CanvasRenderingContext2D,
  };
}

export function clearLabelCanvas(label: LabelCanvas): void {
  label.ctx.clearRect(0, 0, label.canvas.width, label.canvas.height);
}

export function drawPill(
  label: LabelCanvas,
  {
    text,
    background,
    foreground,
    fontSize = 38,
    padX = 26,
    padY = 14,
  }: {
    text: string;
    background: string;
    foreground: string;
    fontSize?: number;
    padX?: number;
    padY?: number;
  },
): void {
  const { ctx, canvas } = label;
  clearLabelCanvas(label);
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
  const metrics = ctx.measureText(text);
  const width = Math.min(canvas.width - 8, Math.ceil(metrics.width) + padX * 2);
  const height = fontSize + padY * 2;
  const x = Math.round((canvas.width - width) / 2);
  const y = Math.round((canvas.height - height) / 2);
  ctx.fillStyle = background;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, height / 2);
  ctx.fill();
  ctx.fillStyle = foreground;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
}

export function createSpriteMesh(
  _gl: THREE.WebGLRenderer | undefined,
  sprite: CanvasSprite,
): THREE.Mesh {
  const mesh = new THREE.Mesh(SPRITE_GEOMETRY, sprite.material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

export interface SquircleLabelOptions {
  title: string;
  cost: string;
  locked?: boolean;
  lockedLabel?: string;
  banking?: boolean;
  outlineOnly?: boolean;
  icon?: IconDefinition;
  surface?: SquircleSurface;
}

interface TextSpec {
  ctx: CanvasRenderingContext2D;
  text: string;
  x: number;
  y: number;
  maxWidth: number;
  baseSize: number;
  fill: string;
  stroke?: string;
}

const LABEL_FONT = 'system-ui, -apple-system, sans-serif';

function fitText(spec: TextSpec, weight = 700): number {
  let size = spec.baseSize;
  while (size > 24) {
    spec.ctx.font = `${weight} ${size}px ${LABEL_FONT}`;
    if (spec.ctx.measureText(spec.text).width <= spec.maxWidth) {
      break;
    }
    size -= 4;
  }
  return size;
}

function drawCenteredText(spec: TextSpec): void {
  const { ctx, text, x, y, fill, stroke } = spec;
  const size = fitText(spec);
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (stroke) {
    ctx.lineWidth = Math.max(8, size * 0.16);
    ctx.strokeStyle = stroke;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

export interface SquircleSurface {
  border: string;
  fill: string;
}

function squircleSurface(locked: boolean, banking: boolean): SquircleSurface {
  if (locked) {
    return { border: '#3f4a5a', fill: 'rgba(71, 85, 105, 0.94)' };
  }
  if (banking) {
    return { border: '#e6a326', fill: 'rgba(186, 128, 16, 0.95)' };
  }
  return { border: '#4f8a5b', fill: 'rgba(63, 122, 76, 0.95)' };
}

function drawSquircleSurface(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  surface: SquircleSurface,
): void {
  ctx.fillStyle = surface.border;
  ctx.beginPath();
  ctx.roundRect(6, 6, width - 12, height - 12, 168);
  ctx.fill();
  ctx.fillStyle = surface.fill;
  ctx.beginPath();
  ctx.roundRect(20, 20, width - 40, height - 40, 156);
  ctx.fill();
}

const PAD_ICON_CENTER_Y = 106;
const PAD_ICON_BADGE_RADIUS = 48;
const PAD_ICON_SIZE = 58;

function drawPadIcon(
  ctx: CanvasRenderingContext2D,
  icon: IconDefinition,
  surface: SquircleSurface,
  locked: boolean,
): void {
  ctx.beginPath();
  ctx.arc(256, PAD_ICON_CENTER_Y, PAD_ICON_BADGE_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = surface.border;
  ctx.fill();

  const [width, height, , , pathData] = icon.icon;
  const path = Array.isArray(pathData) ? pathData.join(' ') : pathData;
  const scale = PAD_ICON_SIZE / Math.max(width, height);
  ctx.save();
  ctx.translate(
    256 - (width * scale) / 2,
    PAD_ICON_CENTER_Y - (height * scale) / 2,
  );
  ctx.scale(scale, scale);
  ctx.fillStyle = locked ? '#cbd5e1' : '#f8fafc';
  ctx.fill(new Path2D(path));
  ctx.restore();
}

function drawLockedNote(options: {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  width: number;
  text: string;
  stroke?: string;
}): void {
  drawCenteredText({
    ctx: options.ctx,
    text: options.text,
    x: options.x,
    y: options.y,
    maxWidth: options.width - 150,
    baseSize: 46,
    fill: '#e2e8f0',
    stroke: options.stroke,
  });
}

/**
 * Draws a ground squircle with the purchase type and cost printed directly on
 * the floor. Plot stations use the same lettering over a transparent canvas so
 * the ground outline stays visible.
 */
export function drawSquircleLabel(
  label: LabelCanvas,
  options: SquircleLabelOptions,
): void {
  const {
    title,
    cost,
    locked = false,
    lockedLabel = 'Locked',
    banking = false,
    outlineOnly = false,
    icon,
    surface = squircleSurface(locked, banking),
  } = options;
  const { ctx, canvas } = label;
  clearLabelCanvas(label);
  const width = canvas.width;
  const centerX = width / 2;

  if (!outlineOnly) {
    drawSquircleSurface(ctx, width, canvas.height, surface);
  }
  if (icon) {
    drawPadIcon(ctx, icon, surface, locked);
  }

  const stroke = outlineOnly ? 'rgba(38, 31, 20, 0.82)' : undefined;
  const primary = locked ? '#cbd5e1' : '#f8fafc';
  drawCenteredText({
    ctx,
    text: title,
    x: centerX,
    y: locked ? 206 : 218,
    maxWidth: width - 110,
    baseSize: 82,
    fill: primary,
    stroke,
  });
  drawCenteredText({
    ctx,
    text: cost,
    x: centerX,
    y: locked ? 312 : 322,
    maxWidth: width - 110,
    baseSize: 94,
    fill: locked ? '#cbd5e1' : '#ffe08a',
    stroke,
  });
  if (locked) {
    drawLockedNote({
      ctx,
      x: centerX,
      y: 400,
      width,
      stroke,
      text: lockedLabel,
    });
  }
}
