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

/**
 * Fork connector for the column layout: leave the parent's right edge, run to
 * the midpoint of the column gap, step vertically, then enter the child's
 * left edge. Straight segments with a single 90° shoulder.
 */
function edgePath(from: PurchaseTreeNode, to: PurchaseTreeNode): string {
  const x1 = from.x + NODE_W;
  const y1 = from.y + NODE_H / 2;
  const x2 = to.x;
  const y2 = to.y + NODE_H / 2;
  const midX = (x1 + x2) / 2;
  return `M ${x1} ${y1} H ${midX} V ${y2} H ${x2}`;
}

/**
 * Card for one purchase track: icon, title, cost-line (buy button with the
 * next price) and level, stacked so nothing truncates. The button buys
 * straight through the same station path as the world pads.
 */
function TreeCard({
  state,
  node,
  onBuyStation,
  onRefundPad,
  onHover,
}: {
  state: GameState;
  node: PurchaseTreeNode;
  onBuyStation?: (id: string) => void;
  onRefundPad?: (id: string) => void;
  onHover: (id: PurchaseId | null) => void;
}) {
  const t = useTranslations();
  const def = PURCHASE_DEFINITIONS[node.id];
  const cost = getPurchaseCost(node.id, node.level);
  const stationId = purchaseStationIdFor(node.id, node.level);
  const bank = state.purchaseBanks[node.id] ?? 0;
  const unlocked = isPurchaseUnlocked(state, node.id);
  const hasNext = hasNextLevel(state, node.id);
  const remaining = Math.max(0, (cost ?? 0) - bank);
  const affordable = cost !== null && state.coins + 0.005 >= remaining;
  const buyLabel =
    node.status === 'maxed'
      ? t('purchases.tree.maxed')
      : !hasNext
        ? t('purchases.tree.maxed')
        : !unlocked
          ? gateLabel(state, node.id, t)
          : t('purchases.buy', {
              cost: formatCurrency(cost ?? 0),
            });
  return (
    <fieldset
      aria-label={t(`purchases.${node.id}.title` as never)}
      data-testid={`egg-tower-tree-node-${node.id}`}
      data-status={node.status}
      onMouseEnter={() => onHover(node.id)}
      onMouseLeave={() => onHover(null)}
      onPointerDown={(event) => event.stopPropagation()}
      className={`absolute m-0 flex flex-col gap-1 rounded-lg border px-2 py-1.5 text-left shadow-sm transition-colors ${STATUS_RING[node.status]}`}
      style={{ left: node.x, top: node.y, width: NODE_W, height: NODE_H }}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="bg-background/70 flex size-6 shrink-0 items-center justify-center rounded-md">
          <FontAwesomeIcon
            icon={PAD_ICONS[def.icon as keyof typeof PAD_ICONS]}
            aria-hidden
            className="size-3"
          />
        </span>
        <span
          className="line-clamp-2 min-w-0 flex-1 text-[11px] leading-tight font-medium"
          data-testid={`egg-tower-tree-title-${node.id}`}
        >
          {t(`purchases.${node.id}.title` as never)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-1">
        <span
          className="text-muted-foreground text-[10px] tabular-nums"
          data-testid={`egg-tower-tree-level-${node.id}`}
        >
          {t('purchases.tree.level', {
            level: node.level,
            max: node.maxLevel,
          })}
        </span>
        {hasNext && unlocked ? null : (
          <span
            className="text-muted-foreground flex items-center gap-1 text-[10px] tabular-nums"
            data-testid={`egg-tower-tree-cost-${node.id}`}
          >
            {node.status === 'locked' ? (
              <Icon icon="lock" aria-hidden className="size-2.5" />
            ) : null}
            {node.nextCost !== null ? formatCurrency(node.nextCost) : null}
          </span>
        )}
      </div>
      {hasNext && unlocked ? (
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!affordable || !onBuyStation}
            onClick={(event) => {
              event.stopPropagation();
              onBuyStation?.(stationId);
            }}
            data-testid={`egg-tower-tree-buy-${node.id}`}
            className="bg-primary text-primary-foreground flex-1 cursor-pointer rounded-md px-1.5 py-0.5 text-[10px] font-medium disabled:cursor-not-allowed disabled:opacity-50"
          >
            {buyLabel}
          </button>
          {bank > 0 && onRefundPad ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onRefundPad(node.id);
              }}
              data-testid={`egg-tower-tree-refund-${node.id}`}
              title={t('purchases.refund')}
              className="text-muted-foreground hover:text-foreground shrink-0 cursor-pointer text-[10px] underline"
            >
              {t('purchases.refund')}
            </button>
          ) : null}
        </div>
      ) : (
        <span
          className={`line-clamp-1 text-[10px] ${!unlocked ? 'text-destructive' : 'text-muted-foreground'}`}
          data-testid={`egg-tower-tree-state-${node.id}`}
        >
          {buyLabel}
        </span>
      )}
    </fieldset>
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
      ) : node.status !== 'maxed' &&
        node.nextCost !== null &&
        !canAffordNextLevel(state, node) ? (
        <p
          className="text-destructive mt-1"
          data-testid={`egg-tower-tree-hover-unaffordable-${node.id}`}
        >
          {t('purchases.tree.unaffordable')} —{' '}
          {t('purchases.tree.needMore', {
            amount: formatCurrency(missingCoins(state, node)),
          })}
        </p>
      ) : null}
    </div>
  );
}

/** Remaining wallet cost of the next level, after subtracting any banked pad money. */
function missingCoins(state: GameState, node: PurchaseTreeNode): number {
  const cost = node.nextCost ?? 0;
  const bank = state.purchaseBanks[node.id] ?? 0;
  return Math.max(0, cost - bank - state.coins);
}

function canAffordNextLevel(state: GameState, node: PurchaseTreeNode): boolean {
  return node.nextCost !== null && missingCoins(state, node) <= 0.005;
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
 * Full-frame column-based purchase tree: the game area between the HUD bars,
 * panned by dragging and zoomed with the wheel, pinch or the side slider.
 * Cards carry their own buy button; hover reveals the description and the
 * unmet gate, and hovering lights the ancestor connectors.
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

  const hoveredNode = hovered ? byId.get(hovered) : undefined;
  // Connector path from the hovered node up through every ancestor
  // requirement edge, so hovering lights the lineage instead of one line.
  const lineage = useMemo(() => {
    const active = hovered;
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
  }, [hovered, byId]);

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
              className="text-muted-foreground hover:text-foreground flex size-6 items-center justify-center rounded-md cursor-pointer"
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
                    state={state}
                    node={node}
                    onBuyStation={onBuyStation}
                    onRefundPad={onRefundPad}
                    onHover={setHovered}
                  />
                ))}
                {hoveredNode ? (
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
        className="text-muted-foreground hover:text-foreground flex size-6 cursor-pointer items-center justify-center rounded-md text-xs"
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
        className="text-muted-foreground hover:text-foreground flex size-6 cursor-pointer items-center justify-center rounded-md text-xs"
      >
        −
      </button>
      <button
        type="button"
        onClick={onFit}
        aria-label={t('purchases.tree.fit')}
        title={t('purchases.tree.fit')}
        data-testid="egg-tower-tree-fit"
        className="text-muted-foreground hover:text-foreground flex size-6 items-center justify-center rounded-md cursor-pointer"
      >
        <Icon icon="expand" aria-hidden className="size-3" />
      </button>
    </div>
  );
}
