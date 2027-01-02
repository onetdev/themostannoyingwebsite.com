'use client';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Icon } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { RefundablePanelProps } from '#/components/overlays/shared';
import type { PurchaseTreeGraph } from '#/game';
import {
  type GameState,
  getPurchaseCost,
  getPurchaseMaxLevel,
  getUnmetRequirement,
  hasNextLevel,
  isPurchaseUnlocked,
  layoutPurchaseTree,
  type NodeStatus,
  PURCHASE_DEFINITIONS,
  type PurchaseId,
  type PurchaseRequirement,
  type PurchaseTreeNode,
  purchaseStationIdFor,
  TREE_CARD,
} from '#/game';
import { useTranslations } from '#/i18n/use-translations';
import { PAD_ICONS } from '#/render/models/pad-style';
import {
  clampTreeZoom,
  TREE_MAX_ZOOM,
  TREE_MIN_ZOOM,
  useTreeViewStore,
} from '#/stores/tree-view';

const NODE_W = TREE_CARD.width;
const NODE_H = TREE_CARD.height;
/** Padding kept around the fitted graph when centring on first open. */
const FIT_PADDING = 24;

const STATUS_RING: Record<NodeStatus, string> = {
  available: 'border-primary/60 bg-card text-foreground',
  owned: 'border-primary bg-primary/10 text-foreground',
  locked: 'border-border bg-muted/40 text-muted-foreground',
  maxed: 'border-border bg-muted/30 text-muted-foreground',
};

/** Gate reason text for a locked node, from its real unmet requirement. */
function gateLabel(
  state: GameState,
  id: PurchaseId,
  t: ReturnType<typeof useTranslations>,
): string {
  const requirement: PurchaseRequirement | null = getUnmetRequirement(
    state,
    id,
  );
  if (!requirement) return '';
  if (requirement.loansPaidOff) {
    return t('purchases.requiresLoans');
  }
  if (requirement.node) {
    return t(`purchases.requires.${requirement.node}` as never);
  }
  if (requirement.stat) {
    const current = state.stats[requirement.stat];
    return t('purchases.requiresStat', {
      current,
      target: requirement.target ?? 0,
      stat: t(`progress.${requirement.stat}` as const),
    });
  }
  return '';
}

type Side = 'left' | 'right' | 'top' | 'bottom';

/** Midpoint of a card's side in graph space. */
function sideAnchor(
  node: PurchaseTreeNode,
  side: Side,
): { x: number; y: number } {
  switch (side) {
    case 'left':
      return { x: node.x, y: node.y + NODE_H / 2 };
    case 'right':
      return { x: node.x + NODE_W, y: node.y + NODE_H / 2 };
    case 'top':
      return { x: node.x + NODE_W / 2, y: node.y };
    case 'bottom':
      return { x: node.x + NODE_W / 2, y: node.y + NODE_H };
  }
}

const OPPOSITE: Record<Side, Side> = {
  left: 'right',
  right: 'left',
  top: 'bottom',
  bottom: 'top',
};

/**
 * Orthogonal connector between two cards. The layout is radial, but the line
 * itself is straight segments with at most one 90° shoulder: pick the parent
 * side facing the child, step out a little, cross the gap, and enter the
 * child on the side facing the parent.
 */
function edgePath(from: PurchaseTreeNode, to: PurchaseTreeNode): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // Exit horizontally when the child is mostly to the side, vertically when
  // it is mostly above/below.
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  const fromSide: Side = horizontal
    ? dx >= 0
      ? 'right'
      : 'left'
    : dy >= 0
      ? 'bottom'
      : 'top';
  const toSide = OPPOSITE[fromSide];
  const a = sideAnchor(from, fromSide);
  const b = sideAnchor(to, toSide);
  const stub = 10;
  if (fromSide === 'left' || fromSide === 'right') {
    const dir = fromSide === 'right' ? 1 : -1;
    const midX = (a.x + dir * stub + b.x) / 2;
    return `M ${a.x} ${a.y} L ${midX} ${a.y} L ${midX} ${b.y} L ${b.x} ${b.y}`;
  }
  const dir = fromSide === 'bottom' ? 1 : -1;
  const midY = (a.y + dir * stub + b.y) / 2;
  return `M ${a.x} ${a.y} L ${a.x} ${midY} L ${b.x} ${midY} L ${b.x} ${b.y}`;
}

/**
 * Compact card: icon column on the left; title, cost and level stacked in
 * three lines so nothing truncates. Status is carried by border/background and
 * the lock glyph.
 */
function TreeCard({
  node,
  isSelected,
  onSelect,
  onHover,
}: {
  node: PurchaseTreeNode;
  isSelected: boolean;
  onSelect: (id: PurchaseId) => void;
  onHover: (id: PurchaseId | null) => void;
}) {
  const t = useTranslations();
  const def = PURCHASE_DEFINITIONS[node.id];
  return (
    <button
      type="button"
      onClick={() => onSelect(node.id)}
      onMouseEnter={() => onHover(node.id)}
      onMouseLeave={() => onHover(null)}
      onPointerDown={(event) => event.stopPropagation()}
      data-testid={`egg-tower-tree-node-${node.id}`}
      data-status={node.status}
      aria-pressed={isSelected}
      className={`absolute flex items-start gap-2 rounded-lg border px-2 py-1.5 text-left shadow-sm transition-colors ${STATUS_RING[node.status]} ${
        isSelected ? 'ring-primary ring-2' : ''
      }`}
      style={{ left: node.x, top: node.y, width: NODE_W, height: NODE_H }}
    >
      <span className="bg-background/70 mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md">
        <FontAwesomeIcon
          icon={PAD_ICONS[def.icon as keyof typeof PAD_ICONS]}
          aria-hidden
          className="size-3.5"
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
        <span
          className="line-clamp-2 text-[11px] font-medium"
          data-testid={`egg-tower-tree-title-${node.id}`}
        >
          {t(`purchases.${node.id}.title` as never)}
        </span>
        <span
          className="text-muted-foreground flex items-center gap-1 text-[10px] tabular-nums"
          data-testid={`egg-tower-tree-cost-${node.id}`}
        >
          {node.status === 'maxed'
            ? t('purchases.tree.maxed')
            : node.nextCost !== null
              ? formatCurrency(node.nextCost)
              : null}
          {node.status === 'locked' ? (
            <Icon icon="lock" aria-hidden className="size-2.5" />
          ) : null}
        </span>
        <span
          className="text-muted-foreground text-[10px] tabular-nums"
          data-testid={`egg-tower-tree-level-${node.id}`}
        >
          {t('purchases.tree.level', {
            level: node.level,
            max: node.maxLevel,
          })}
        </span>
      </span>
    </button>
  );
}

/** Hover popover with the fuller description and the real gate reason. */
function HoverDetail({
  state,
  node,
}: {
  state: GameState;
  node: PurchaseTreeNode;
}) {
  const t = useTranslations();
  return (
    <div
      role="tooltip"
      data-testid={`egg-tower-tree-hover-${node.id}`}
      className="bg-popover text-popover-foreground pointer-events-none absolute z-30 w-56 rounded-lg border p-2 text-[11px] shadow-md"
      style={{ left: node.x, top: node.y + NODE_H + 6 }}
    >
      <p className="font-medium">{t(`purchases.${node.id}.title` as never)}</p>
      <p className="text-muted-foreground">
        {t(`purchases.${node.id}.description` as never)}
      </p>
      {node.status === 'locked' ? (
        <p className="text-destructive mt-1">{gateLabel(state, node.id, t)}</p>
      ) : null}
    </div>
  );
}

interface TreeView {
  scale: number;
  offset: { x: number; y: number };
}

/** Scale that fits the whole graph inside the canvas, floored at the min zoom. */
function fitScale(
  canvas: { width: number; height: number },
  project: PurchaseTreeGraph,
): number {
  if (canvas.width <= 0 || canvas.height <= 0) return 1;
  const fit = Math.min(
    (canvas.width - FIT_PADDING * 2) / project.extent.width,
    (canvas.height - FIT_PADDING * 2) / project.extent.height,
  );
  return clampTreeZoom(Math.min(1, fit));
}

/** Offset that centres the graph in the canvas at the given scale. */
function centreOffset(
  canvas: { width: number; height: number },
  project: PurchaseTreeGraph,
  scale: number,
): { x: number; y: number } {
  return {
    x: (canvas.width - project.extent.width * scale) / 2,
    y: (canvas.height - project.extent.height * scale) / 2,
  };
}

/** Zoom around a canvas-space point so that point stays fixed on screen. */
function zoomAt(
  view: TreeView,
  point: { x: number; y: number },
  scale: number,
): TreeView {
  const next = clampTreeZoom(scale);
  const ratio = next / view.scale;
  return {
    scale: next,
    offset: {
      x: point.x - (point.x - view.offset.x) * ratio,
      y: point.y - (point.y - view.offset.y) * ratio,
    },
  };
}

/**
 * Full-frame radial purchase tree: the game area between the HUD bars, panned
 * by dragging and zoomed with the wheel, pinch or the side slider. Cards stay
 * compact; hover reveals details and a click opens the next-level action card.
 */
export function PurchaseTreeOverlay({
  state,
  onBuyStation,
  onRefundPad,
  onClose,
}: RefundablePanelProps & { onClose: () => void }) {
  const t = useTranslations();
  const graph = useMemo(() => layoutPurchaseTree(state), [state]);
  const byId = useMemo(
    () => new Map(graph.nodes.map((node) => [node.id, node])),
    [graph],
  );
  const rememberedScale = useTreeViewStore((store) => store.scale);
  const setRememberedScale = useTreeViewStore((store) => store.setScale);
  const [view, setView] = useState<TreeView>({
    scale: rememberedScale ?? 1,
    offset: { x: 0, y: 0 },
  });
  const [isReady, setIsReady] = useState(false);
  const [selected, setSelected] = useState<PurchaseId | null>(null);
  const [hovered, setHovered] = useState<PurchaseId | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const pinch = useRef<{
    startDistance: number;
    startScale: number;
    startMid: { x: number; y: number };
    startOffset: { x: number; y: number };
  } | null>(null);

  // Initial view: remember the player's zoom, but the first ever open starts
  // zoomed out to fit the whole tree.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const canvas = { width: el.clientWidth, height: el.clientHeight };
    const scale = rememberedScale ?? fitScale(canvas, graph);
    setView({ scale, offset: centreOffset(canvas, graph, scale) });
    setIsReady(true);
    // Only run on mount / when the graph extent changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph.extent.width, graph.extent.height]);

  // Wheel zoom anchored at the cursor (non-passive so the page does not scroll).
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const point = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
      const factor = Math.exp(-event.deltaY * 0.0015);
      userZoomed.current = true;
      setView((current) => {
        const next = zoomAt(current, point, current.scale * factor);
        return next;
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Persist the zoom scale only after a player gesture, so the first-open fit
  // keeps adapting to the viewport instead of freezing at one scale.
  const userZoomed = useRef(false);
  const markUserZoom = useCallback(() => {
    userZoomed.current = true;
  }, []);
  useEffect(() => {
    if (!isReady || !userZoomed.current) return;
    setRememberedScale(view.scale);
  }, [isReady, setRememberedScale, view.scale]);

  const canvasPoint = useCallback((clientX: number, clientY: number) => {
    const el = canvasRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      pointers.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
      if (pointers.current.size === 2) {
        const [a, b] = [...pointers.current.values()];
        if (!a || !b) return;
        const mid = {
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
        };
        pinch.current = {
          startDistance: Math.hypot(a.x - b.x, a.y - b.y),
          startScale: view.scale,
          startMid: canvasPoint(mid.x, mid.y),
          startOffset: view.offset,
        };
        drag.current = null;
        return;
      }
      drag.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: view.offset.x,
        originY: view.offset.y,
      };
    },
    [canvasPoint, view.offset.x, view.offset.y, view.scale],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (pointers.current.has(event.pointerId)) {
        pointers.current.set(event.pointerId, {
          x: event.clientX,
          y: event.clientY,
        });
      }
      const pinchState = pinch.current;
      if (pinchState && pointers.current.size >= 2) {
        const [a, b] = [...pointers.current.values()];
        if (!a || !b) return;
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const midPoint = canvasPoint(mid.x, mid.y);
        const scale = clampTreeZoom(
          pinchState.startScale * (distance / pinchState.startDistance),
        );
        const ratio = scale / pinchState.startScale;
        userZoomed.current = true;
        setView({
          scale,
          offset: {
            x:
              midPoint.x -
              (pinchState.startMid.x - pinchState.startOffset.x) * ratio,
            y:
              midPoint.y -
              (pinchState.startMid.y - pinchState.startOffset.y) * ratio,
          },
        });
        return;
      }
      const current = drag.current;
      if (!current) return;
      setView((previous) => ({
        ...previous,
        offset: {
          x: current.originX + event.clientX - current.startX,
          y: current.originY + event.clientY - current.startY,
        },
      }));
    },
    [canvasPoint],
  );

  const onPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      pointers.current.delete(event.pointerId);
      if (pinch.current && pointers.current.size < 2) {
        pinch.current = null;
      }
      if (drag.current?.pointerId === event.pointerId) {
        drag.current = null;
      }
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    },
    [],
  );

  const resetToFit = useCallback(() => {
    const el = canvasRef.current;
    if (!el) return;
    const canvas = { width: el.clientWidth, height: el.clientHeight };
    const scale = fitScale(canvas, graph);
    setView({ scale, offset: centreOffset(canvas, graph, scale) });
  }, [graph]);

  const selectedNode = selected ? byId.get(selected) : undefined;
  const hoveredNode = hovered ? byId.get(hovered) : undefined;
  // Connector path from the hovered/selected node up through every ancestor
  // requirement edge, so hovering lights the lineage instead of one line.
  const lineage = useMemo(() => {
    const active = hovered ?? selected;
    const edges = new Set<string>();
    if (!active) return edges;
    const visited = new Set<PurchaseId>();
    let current: PurchaseId | null = active;
    while (current && !visited.has(current)) {
      visited.add(current);
      const parent: PurchaseId | null = byId.get(current)?.parent ?? null;
      if (!parent) break;
      edges.add(`${parent}-${current}`);
      current = parent;
    }
    return edges;
  }, [hovered, selected, byId]);

  return (
    <div
      className="bg-background/95 pointer-events-auto absolute inset-x-0 top-12 bottom-12 z-20 overflow-hidden backdrop-blur-sm"
      data-testid="egg-tower-purchase-tree"
      role="dialog"
      aria-label={t('purchases.tree.title')}
    >
      <div className="flex h-full min-h-0 w-full">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-1.5">
            <span className="text-xs font-semibold">
              {t('purchases.tree.title')}
            </span>
            <span className="text-muted-foreground hidden text-[10px] sm:inline">
              {t('purchases.tree.hint')}
            </span>
            <button
              type="button"
              onClick={onClose}
              data-testid="egg-tower-purchase-tree-close"
              aria-label={t('purchases.tree.close')}
              className="text-muted-foreground hover:text-foreground flex size-6 items-center justify-center rounded-md"
            >
              <Icon icon="close" aria-hidden className="size-3" />
            </button>
          </div>
          <div className="flex min-h-0 flex-1">
            <div
              ref={canvasRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              data-testid="egg-tower-tree-canvas"
              className="relative min-h-0 min-w-0 flex-1 cursor-grab touch-none overflow-hidden select-none active:cursor-grabbing"
            >
              <div
                className="absolute origin-top-left"
                data-testid="egg-tower-tree-viewport"
                style={{
                  transform: `translate(${view.offset.x}px, ${view.offset.y}px) scale(${view.scale})`,
                  width: graph.extent.width,
                  height: graph.extent.height,
                }}
              >
                <svg
                  aria-hidden
                  className="pointer-events-none absolute inset-0 overflow-visible"
                  width={graph.extent.width}
                  height={graph.extent.height}
                >
                  {graph.edges.map((edge) => {
                    const from = byId.get(edge.from);
                    const to = byId.get(edge.to);
                    if (!from || !to) return null;
                    const key = `${edge.from}-${edge.to}`;
                    const isLineage = lineage.has(key);
                    return (
                      <path
                        key={key}
                        d={edgePath(from, to)}
                        fill="none"
                        stroke="currentColor"
                        strokeOpacity={
                          isLineage ? 0.9 : edge.unlocked ? 0.45 : 0.18
                        }
                        strokeWidth={isLineage ? 2.5 : 1.5}
                        strokeDasharray={edge.unlocked ? undefined : '4 4'}
                        vectorEffect="non-scaling-stroke"
                        data-testid={`egg-tower-tree-edge-${edge.from}-${edge.to}`}
                        data-lineage={isLineage ? 'true' : undefined}
                        className="text-primary transition-[stroke-opacity,stroke-width]"
                      />
                    );
                  })}
                </svg>
                {graph.nodes.map((node) => (
                  <TreeCard
                    key={node.id}
                    node={node}
                    isSelected={selected === node.id}
                    onSelect={setSelected}
                    onHover={setHovered}
                  />
                ))}
                {hoveredNode && hoveredNode.id !== selected ? (
                  <HoverDetail state={state} node={hoveredNode} />
                ) : null}
              </div>
            </div>
            <TreeZoomControl
              scale={view.scale}
              onScaleChange={(scale) => {
                markUserZoom();
                setView((current) =>
                  zoomAt(current, canvasCentre(canvasRef), scale),
                );
              }}
              onFit={() => {
                markUserZoom();
                resetToFit();
              }}
            />
          </div>
        </div>
        {selectedNode ? (
          <TreeActionCard
            state={state}
            node={selectedNode}
            onBuyStation={onBuyStation}
            onRefundPad={onRefundPad}
            onClose={() => setSelected(null)}
          />
        ) : null}
      </div>
    </div>
  );
}

/** Centre of the canvas in canvas-space, for slider-driven zoom. */
function canvasCentre(ref: React.RefObject<HTMLDivElement | null>): {
  x: number;
  y: number;
} {
  const el = ref.current;
  if (!el) return { x: 0, y: 0 };
  return { x: el.clientWidth / 2, y: el.clientHeight / 2 };
}

/** Side-mounted zoom slider with a fit button. */
function TreeZoomControl({
  scale,
  onScaleChange,
  onFit,
}: {
  scale: number;
  onScaleChange: (scale: number) => void;
  onFit: () => void;
}) {
  const t = useTranslations();
  return (
    <div
      className="flex w-10 shrink-0 flex-col items-center justify-center gap-1.5 border-l px-1 py-2"
      data-testid="egg-tower-tree-zoom"
    >
      <button
        type="button"
        onClick={() => onScaleChange(scale * 1.2)}
        aria-label={t('purchases.tree.zoomIn')}
        data-testid="egg-tower-tree-zoom-in"
        className="text-muted-foreground hover:text-foreground flex size-6 items-center justify-center rounded-md text-xs"
      >
        +
      </button>
      <input
        type="range"
        min={TREE_MIN_ZOOM}
        max={TREE_MAX_ZOOM}
        step={0.01}
        value={scale}
        onChange={(event) => onScaleChange(Number(event.target.value))}
        aria-label={t('purchases.tree.zoom')}
        data-testid="egg-tower-tree-zoom-slider"
        className="h-24 w-6 cursor-pointer accent-current"
        style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
      />
      <button
        type="button"
        onClick={() => onScaleChange(scale / 1.2)}
        aria-label={t('purchases.tree.zoomOut')}
        data-testid="egg-tower-tree-zoom-out"
        className="text-muted-foreground hover:text-foreground flex size-6 items-center justify-center rounded-md text-xs"
      >
        −
      </button>
      <button
        type="button"
        onClick={onFit}
        aria-label={t('purchases.tree.fit')}
        title={t('purchases.tree.fit')}
        data-testid="egg-tower-tree-fit"
        className="text-muted-foreground hover:text-foreground flex size-6 items-center justify-center rounded-md"
      >
        <Icon icon="expand" aria-hidden className="size-3" />
      </button>
    </div>
  );
}

/** Floating action card for the selected node (docked right on wide frames). */
function TreeActionCard({
  state,
  node,
  onBuyStation,
  onRefundPad,
  onClose,
}: {
  state: GameState;
  node: PurchaseTreeNode;
  onBuyStation?: (id: string) => void;
  onRefundPad?: (id: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations();
  const cost = getPurchaseCost(node.id, node.level);
  const stationId = purchaseStationIdFor(node.id, node.level);
  const unlocked = isPurchaseUnlocked(state, node.id);
  const bank = state.purchaseBanks[node.id] ?? 0;
  const hasNext = hasNextLevel(state, node.id);
  const affordable =
    cost !== null && state.coins + 0.005 >= Math.max(0, cost - bank);
  return (
    <aside
      data-testid="egg-tower-tree-action"
      className="bg-background flex w-48 shrink-0 flex-col gap-2 overflow-y-auto border-l p-3 text-[11px]"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-semibold">
          {t(`purchases.${node.id}.title` as never)}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('purchases.tree.close')}
          className="text-muted-foreground hover:text-foreground"
        >
          <Icon icon="close" aria-hidden className="size-3" />
        </button>
      </div>
      <p className="text-muted-foreground">
        {t(`purchases.${node.id}.description` as never)}
      </p>
      <p className="text-muted-foreground">
        {t('purchases.tree.level', {
          level: node.level,
          max: getPurchaseMaxLevel(node.id),
        })}
      </p>
      {!hasNext ? (
        <span className="font-medium">{t('upgrades.maxed')}</span>
      ) : !unlocked ? (
        <span className="text-destructive">{gateLabel(state, node.id, t)}</span>
      ) : (
        <>
          {cost !== null ? (
            <span className="tabular-nums">{formatCurrency(cost)}</span>
          ) : null}
          {bank > 0 ? (
            <span className="text-muted-foreground tabular-nums">
              {t('purchases.tree.banked', {
                amount: formatCurrency(bank),
              })}
            </span>
          ) : null}
          <button
            type="button"
            disabled={!affordable || !onBuyStation}
            onClick={() => onBuyStation?.(stationId)}
            data-testid={`egg-tower-tree-buy-${node.id}`}
            className="bg-primary text-primary-foreground rounded-md px-2 py-1 text-[11px] font-medium disabled:opacity-50"
          >
            {t('purchases.buy', {
              cost: formatCurrency(cost ?? 0),
            })}
          </button>
          {bank > 0 && onRefundPad ? (
            <button
              type="button"
              onClick={() => onRefundPad(node.id)}
              data-testid={`egg-tower-tree-refund-${node.id}`}
              className="text-muted-foreground hover:text-foreground text-[10px] underline"
            >
              {t('purchases.refund')}
            </button>
          ) : null}
        </>
      )}
    </aside>
  );
}
