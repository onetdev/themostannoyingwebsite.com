import type { OrderLine, ProductId } from '#/game';
import { clearLabelCanvas, type LabelCanvas } from '#/render/core/draw-sprite';
import { getWorldBarTone } from '#/render/core/progress';

export type OrderIconKind =
  'rawEgg' | 'cookedEgg' | 'bread' | 'milk' | 'cheese' | 'butter';

export const ORDER_BUBBLE_WIDTH = 512;
export const ORDER_BUBBLE_HEIGHT = 96;
export const ORDER_BUBBLE_PIXEL_SCALE = 0.0042;

const PILL_BACKGROUND = '#fff7e0';
const PILL_BORDER = '#d9bf8a';
const INK = '#3b2a24';
const FONT = '700 30px system-ui, -apple-system, sans-serif';
const ICON_SIZE = 36;
const COUNT_ICON_GAP = 6;
const ITEM_GAP = 16;
const PAD_X = 20;
const PILL_HEIGHT = 74;

export interface OrderBubbleItem {
  product: ProductId;
  remaining: number;
  icon: OrderIconKind;
}

const ORDER_ICON_BY_PRODUCT: Partial<Record<ProductId, OrderIconKind>> = {
  rawEgg: 'rawEgg',
  cookedEgg: 'cookedEgg',
  bread: 'bread',
  milk: 'milk',
  cheese: 'cheese',
  butter: 'butter',
};

/** Maps an orderable product to its pictogram, falling back to a plain egg. */
export function getOrderIconKind(product: ProductId): OrderIconKind {
  return ORDER_ICON_BY_PRODUCT[product] ?? 'rawEgg';
}

/**
 * Quantizes patience for both the sprite redraw key and the drawn bar so the
 * canvas texture only refreshes a bounded number of times while draining.
 */
export const ORDER_PATIENCE_STEPS = 64;

export function quantizeOrderPatience(ratio: number): number {
  const clamped = Math.min(Math.max(ratio, 0), 1);
  return Math.round(clamped * ORDER_PATIENCE_STEPS) / ORDER_PATIENCE_STEPS;
}

export function getOrderBubbleItems(
  order: readonly OrderLine[],
): OrderBubbleItem[] {
  return order
    .filter((line) => line.remaining > 0)
    .map((line) => ({
      product: line.product,
      remaining: line.remaining,
      icon: getOrderIconKind(line.product),
    }));
}

/** Stable cache key so the sprite only redraws when an order changes. */
export function getOrderBubbleKey(
  items: readonly OrderBubbleItem[],
  patienceRatio?: number,
): string {
  const base = items.map((item) => `${item.icon}:${item.remaining}`).join('|');
  if (patienceRatio === undefined) {
    return base;
  }
  return `${base}#patience:${Math.round(quantizeOrderPatience(patienceRatio) * ORDER_PATIENCE_STEPS)}`;
}

function fillShape(
  ctx: CanvasRenderingContext2D,
  path: () => void,
  fill: string,
  stroke?: string,
): void {
  ctx.beginPath();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function fillRounded(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; width: number; height: number; radius: number },
  fill: string,
  stroke?: string,
): void {
  fillShape(
    ctx,
    () => ctx.roundRect(rect.x, rect.y, rect.width, rect.height, rect.radius),
    fill,
    stroke,
  );
}

function fillCircle(
  ctx: CanvasRenderingContext2D,
  circle: { cx: number; cy: number; radius: number },
  fill: string,
  stroke?: string,
): void {
  fillShape(
    ctx,
    () => ctx.arc(circle.cx, circle.cy, circle.radius, 0, Math.PI * 2),
    fill,
    stroke,
  );
}

function drawRawEgg(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
): void {
  ctx.beginPath();
  ctx.ellipse(cx, cy + size * 0.02, size * 0.31, size * 0.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f7e3b8';
  ctx.fill();
  ctx.strokeStyle = '#b98a4a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(
    cx - size * 0.11,
    cy - size * 0.14,
    size * 0.07,
    size * 0.11,
    -0.4,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#fff6df';
  ctx.fill();
}

function drawCookedEgg(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
): void {
  ctx.beginPath();
  ctx.ellipse(cx, cy, size * 0.43, size * 0.34, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#fffaf0';
  ctx.fill();
  ctx.strokeStyle = '#cbb994';
  ctx.lineWidth = 2;
  ctx.stroke();
  fillCircle(ctx, { cx, cy, radius: size * 0.17 }, '#f2b632', '#c98a1e');
  fillCircle(
    ctx,
    { cx: cx - size * 0.06, cy: cy - size * 0.05, radius: size * 0.05 },
    '#ffe08a',
  );
}

function drawBread(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
): void {
  const width = size * 0.74;
  const height = size * 0.58;
  fillRounded(
    ctx,
    {
      x: cx - width / 2,
      y: cy - height / 2,
      width,
      height,
      radius: size * 0.13,
    },
    '#d99a45',
    '#8a5526',
  );
  fillRounded(
    ctx,
    {
      x: cx - width * 0.34,
      y: cy - height * 0.3,
      width: width * 0.68,
      height: height * 0.6,
      radius: size * 0.08,
    },
    '#f0c36a',
  );
  ctx.fillStyle = '#b9772e';
  for (const [dx, dy] of [
    [-0.16, -0.08],
    [0.12, 0.04],
    [-0.02, 0.14],
  ] as const) {
    fillCircle(
      ctx,
      { cx: cx + dx * size, cy: cy + dy * size, radius: size * 0.032 },
      '#b9772e',
    );
  }
}

function drawMilk(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
): void {
  const width = size * 0.42;
  const height = size * 0.62;
  fillRounded(
    ctx,
    {
      x: cx - width / 2,
      y: cy - height / 2,
      width,
      height,
      radius: size * 0.08,
    },
    '#f4f6f8',
    '#9aa7b2',
  );
  ctx.fillStyle = '#58a7c8';
  ctx.fillRect(
    cx - width * 0.3,
    cy - height * 0.12,
    width * 0.6,
    height * 0.18,
  );
  ctx.fillStyle = '#c9d4db';
  ctx.fillRect(cx - width * 0.35, cy - height / 2, width * 0.7, size * 0.08);
}

function drawCheese(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
): void {
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.42, cy + size * 0.26);
  ctx.lineTo(cx + size * 0.42, cy + size * 0.26);
  ctx.lineTo(cx + size * 0.12, cy - size * 0.3);
  ctx.closePath();
  ctx.fillStyle = '#f6c744';
  ctx.fill();
  ctx.strokeStyle = '#b8861e';
  ctx.lineWidth = 2;
  ctx.stroke();
  fillCircle(
    ctx,
    { cx: cx - size * 0.13, cy: cy + size * 0.07, radius: size * 0.07 },
    '#d9a52b',
  );
  fillCircle(
    ctx,
    { cx: cx + size * 0.15, cy: cy + size * 0.16, radius: size * 0.05 },
    '#d9a52b',
  );
}

function drawButter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
): void {
  const width = size * 0.8;
  const height = size * 0.52;
  fillRounded(
    ctx,
    {
      x: cx - width / 2,
      y: cy - height / 2,
      width,
      height,
      radius: size * 0.09,
    },
    '#f9e59b',
    '#c9a646',
  );
  ctx.fillStyle = '#e8c95c';
  ctx.fillRect(cx - width * 0.1, cy - height / 2, width * 0.2, height);
}

export function drawOrderIcon(
  ctx: CanvasRenderingContext2D,
  icon: OrderIconKind,
  point: { cx: number; cy: number; size?: number },
): void {
  const { cx, cy, size = ICON_SIZE } = point;
  switch (icon) {
    case 'rawEgg':
      drawRawEgg(ctx, cx, cy, size);
      break;
    case 'cookedEgg':
      drawCookedEgg(ctx, cx, cy, size);
      break;
    case 'bread':
      drawBread(ctx, cx, cy, size);
      break;
    case 'milk':
      drawMilk(ctx, cx, cy, size);
      break;
    case 'cheese':
      drawCheese(ctx, cx, cy, size);
      break;
    case 'butter':
      drawButter(ctx, cx, cy, size);
      break;
  }
}

interface BubbleRowLayout {
  countText: string;
  countWidth: number;
  width: number;
}

function measureBubbleRows(
  ctx: CanvasRenderingContext2D,
  items: readonly OrderBubbleItem[],
): BubbleRowLayout[] {
  ctx.font = FONT;
  return items.map((item) => {
    const countText = `${item.remaining}×`;
    const countWidth = ctx.measureText(countText).width;
    return {
      countText,
      countWidth,
      width: countWidth + COUNT_ICON_GAP + ICON_SIZE,
    };
  });
}

function drawOrderRow(
  ctx: CanvasRenderingContext2D,
  item: OrderBubbleItem,
  row: BubbleRowLayout,
  position: { x: number; centerY: number },
): void {
  const { x, centerY } = position;
  ctx.font = FONT;
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(row.countText, x, centerY + 1);
  const iconCenterX = x + row.countWidth + COUNT_ICON_GAP + ICON_SIZE / 2;
  drawOrderIcon(ctx, item.icon, { cx: iconCenterX, cy: centerY });
}

const PATIENCE_BAR_HEIGHT = 8;
const PATIENCE_BAR_INSET = 18;
const PATIENCE_TRACK = '#e7d7b4';
const PATIENCE_COLOR_BY_TONE: Record<'green' | 'amber' | 'red', string> = {
  green: '#55c26a',
  amber: '#f0b63a',
  red: '#e0453a',
};

/** Maps a 0..1 patience ratio to its drain-bar tone. */
export function getOrderPatienceColor(ratio: number): string {
  return PATIENCE_COLOR_BY_TONE[getWorldBarTone(ratio)];
}

function drawPatienceBar(
  ctx: CanvasRenderingContext2D,
  area: { x: number; y: number; width: number; height: number },
  ratio: number,
): void {
  const clamped = Math.min(Math.max(ratio, 0), 1);
  fillRounded(
    ctx,
    {
      x: area.x,
      y: area.y,
      width: area.width,
      height: area.height,
      radius: area.height / 2,
    },
    PATIENCE_TRACK,
  );
  const fillWidth = Math.max(
    clamped > 0 ? area.height : 0,
    area.width * clamped,
  );
  if (fillWidth <= 0) {
    return;
  }
  fillRounded(
    ctx,
    {
      x: area.x,
      y: area.y,
      width: fillWidth,
      height: area.height,
      radius: area.height / 2,
    },
    PATIENCE_COLOR_BY_TONE[getWorldBarTone(clamped)],
  );
}

/**
 * Draws a compact order pill with a count and pictogram per pending line.
 * The canvas is fixed size so the sprite mesh never reallocates; the pill is
 * centered and only as wide as its contents. When `patienceRatio` is supplied
 * a slim countdown bar drains along the bottom inside edge of the pill
 * (green → amber → red) so impending anger reads before the customer leaves.
 */
export function drawOrderBubble(
  label: LabelCanvas,
  items: readonly OrderBubbleItem[],
  patienceRatio?: number,
): void {
  const { ctx, canvas } = label;
  clearLabelCanvas(label);
  if (items.length === 0) {
    return;
  }

  const rows = measureBubbleRows(ctx, items);
  const contentWidth =
    rows.reduce((total, row) => total + row.width, 0) +
    ITEM_GAP * Math.max(0, rows.length - 1);
  const maxWidth = canvas.width - 12;
  const pillWidth = Math.min(maxWidth, Math.ceil(contentWidth) + PAD_X * 2);
  const pillHeight = PILL_HEIGHT;
  const pillX = Math.round((canvas.width - pillWidth) / 2);
  const pillY = Math.round((canvas.height - pillHeight) / 2);
  const centerY = canvas.height / 2;

  fillRounded(
    ctx,
    {
      x: pillX,
      y: pillY,
      width: pillWidth,
      height: pillHeight,
      radius: pillHeight / 2,
    },
    PILL_BACKGROUND,
    PILL_BORDER,
  );

  let cursor = Math.round((canvas.width - contentWidth) / 2);
  items.forEach((item, index) => {
    const row = rows[index];
    if (!row) {
      return;
    }
    drawOrderRow(ctx, item, row, { x: cursor, centerY });
    cursor += row.width + ITEM_GAP;
  });

  if (patienceRatio !== undefined) {
    const barWidth = Math.max(20, pillWidth - PATIENCE_BAR_INSET * 2);
    drawPatienceBar(
      ctx,
      {
        x: Math.round((canvas.width - barWidth) / 2),
        y: pillY + pillHeight - PATIENCE_BAR_HEIGHT - 5,
        width: barWidth,
        height: PATIENCE_BAR_HEIGHT,
      },
      quantizeOrderPatience(patienceRatio),
    );
  }
}
