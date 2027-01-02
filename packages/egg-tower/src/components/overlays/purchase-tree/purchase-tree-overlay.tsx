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
import {
  type GameState,
  getPurchaseCost,
  getPurchaseMaxLevel,
  hasNextLevel,
  isPurchaseUnlocked,
  layoutPurchaseTree,
  type NodeStatus,
  PURCHASE_DEFINITIONS,
  type PurchaseId,
  type PurchaseTreeNode,
  purchaseStationIdFor,
} from '#/game';
import { useTranslations } from '#/i18n/use-translations';
import { PAD_ICONS } from '#/render/models/pad-style';

/** World-space grid unit for the tree canvas. */
const NODE_W = 148;
const NODE_H = 56;
const COL_GAP = 56;
const ROW_GAP = 14;
const PAD = 40;

const STATUS_RING: Record<NodeStatus, string> = {
  available: 'border-primary/60 bg-card text-foreground',
  owned: 'border-primary bg-primary/10 text-foreground',
  locked: 'border-border bg-muted/40 text-muted-foreground',
  maxed: 'border-border bg-muted/30 text-muted-foreground',
};

function nodePosition(node: PurchaseTreeNode) {
  return {
    x: PAD + node.column * (NODE_W + COL_GAP),
    y: PAD + node.row * (NODE_H + ROW_GAP),
  };
}

function edgePath(from: PurchaseTreeNode, to: PurchaseTreeNode): string {
  const a = nodePosition(from);
  const b = nodePosition(to);
  const x1 = a.x + NODE_W;
  const y1 = a.y + NODE_H / 2;
  const x2 = b.x;
  const y2 = b.y + NODE_H / 2;
  const mid = x1 + (x2 - x1) / 2;
  return `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`;
}

function statusKey(
  status: NodeStatus,
): 'locked' | 'available' | 'owned' | 'maxed' {
  return status;
}

interface TreeTerrain {
  width: number;
  height: number;
}

function layoutExtent(nodes: readonly PurchaseTreeNode[]): TreeTerrain {
  let width = 0;
  let height = 0;
  for (const node of nodes) {
    const pos = nodePosition(node);
    width = Math.max(width, pos.x + NODE_W + PAD);
    height = Math.max(height, pos.y + NODE_H + PAD);
  }
  return { width, height };
}

/** Compact card contents: icon, name, cost or max, status marker. */
function TreeCard({
  state,
  node,
  isSelected,
  onSelect,
  onHover,
}: {
  state: GameState;
  node: PurchaseTreeNode;
  isSelected: boolean;
  onSelect: (id: PurchaseId) => void;
  onHover: (id: PurchaseId | null) => void;
}) {
  const t = useTranslations();
  const def = PURCHASE_DEFINITIONS[node.id];
  const pos = nodePosition(node);
  const statusLabel = t(`purchases.tree.${statusKey(node.status)}` as never);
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
      title={`${t(`purchases.${node.id}.title` as never)} — ${statusLabel}`}
      className={`absolute flex items-center gap-2 rounded-lg border px-2 text-left shadow-sm transition-colors ${STATUS_RING[node.status]} ${
        isSelected ? 'ring-2 ring-primary' : ''
      }`}
      style={{ left: pos.x, top: pos.y, width: NODE_W, height: NODE_H }}
    >
      <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-background/70">
        <FontAwesomeIcon
          icon={PAD_ICONS[def.icon as keyof typeof PAD_ICONS]}
          aria-hidden
          className="size-3.5"
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="truncate text-[11px] font-medium">
          {t(`purchases.${node.id}.title` as never)}
        </span>
        <span className="text-muted-foreground flex items-center gap-1 text-[10px] tabular-nums">
          {node.status === 'maxed'
            ? t('purchases.tree.maxed')
            : node.nextCost !== null
              ? formatCurrency(node.nextCost)
              : null}
          {node.status === 'locked' ? (
            <Icon icon="lock" aria-hidden className="size-2.5" />
          ) : null}
        </span>
      </span>
      {node.level > 0 && node.maxLevel > 1 ? (
        <span className="text-muted-foreground shrink-0 text-[10px] tabular-nums">
          {t('purchases.tree.level', {
            level: node.level,
            max: node.maxLevel,
          })}
        </span>
      ) : null}
    </button>
  );
}

/** Hover popover with the fuller description and next-level effect. */
function HoverDetail({ node }: { node: PurchaseTreeNode }) {
  const t = useTranslations();
  const pos = nodePosition(node);
  return (
    <div
      role="tooltip"
      data-testid={`egg-tower-tree-hover-${node.id}`}
      className="bg-popover text-popover-foreground pointer-events-none absolute z-30 w-56 rounded-lg border p-2 text-[11px] shadow-md"
      style={{ left: pos.x, top: pos.y + NODE_H + 6 }}
    >
      <p className="font-medium">{t(`purchases.${node.id}.title` as never)}</p>
      <p className="text-muted-foreground">
        {t(`purchases.${node.id}.description` as never)}
      </p>
      {node.status === 'locked' ? (
        <p className="text-destructive mt-1">
          {t(`purchases.requires.${node.parent ?? 'barn'}` as never)}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Full-frame purchase tree: the game area between the HUD bars, panned by
 * dragging the background. Cards are compact; hover reveals details and a
 * click opens the next-level action card.
 */
export function PurchaseTreeOverlay({
  state,
  onBuyStation,
  onRefundPad,
  onClose,
}: RefundablePanelProps & { onClose: () => void }) {
  const t = useTranslations();
  const graph = useMemo(() => layoutPurchaseTree(state), [state]);
  const extent = useMemo(() => layoutExtent(graph.nodes), [graph]);
  const byId = useMemo(
    () => new Map(graph.nodes.map((node) => [node.id, node])),
    [graph],
  );
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [selected, setSelected] = useState<PurchaseId | null>(null);
  const [hovered, setHovered] = useState<PurchaseId | null>(null);
  const drag = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  // Centre the graph on first open so small trees sit in the middle.
  const canvasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    setOffset({
      x: Math.max(0, (el.clientWidth - extent.width) / 2),
      y: Math.max(0, (el.clientHeight - extent.height) / 2),
    });
  }, [extent.height, extent.width]);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      drag.current = {
        startX: event.clientX,
        startY: event.clientY,
        originX: offset.x,
        originY: offset.y,
      };
    },
    [offset.x, offset.y],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const current = drag.current;
      if (!current) return;
      setOffset({
        x: current.originX + event.clientX - current.startX,
        y: current.originY + event.clientY - current.startY,
      });
    },
    [],
  );

  const onPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      drag.current = null;
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    },
    [],
  );

  const selectedNode = selected ? byId.get(selected) : undefined;
  const hoveredNode = hovered ? byId.get(hovered) : undefined;

  return (
    <div
      className="pointer-events-auto absolute inset-x-0 top-12 bottom-12 z-20 overflow-hidden bg-background/95 backdrop-blur-sm"
      data-testid="egg-tower-purchase-tree"
      role="dialog"
      aria-label={t('purchases.tree.title')}
    >
      <div className="flex h-full w-full min-h-0">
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
          <div
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            data-testid="egg-tower-tree-canvas"
            className="relative min-h-0 flex-1 cursor-grab overflow-hidden touch-none select-none active:cursor-grabbing"
          >
            <div
              className="absolute origin-top-left"
              style={{
                transform: `translate(${offset.x}px, ${offset.y}px)`,
                width: extent.width,
                height: extent.height,
              }}
            >
              <svg
                aria-hidden
                className="pointer-events-none absolute inset-0"
                width={extent.width}
                height={extent.height}
              >
                {graph.edges.map((edge) => {
                  const from = byId.get(edge.from);
                  const to = byId.get(edge.to);
                  if (!from || !to) return null;
                  return (
                    <path
                      key={`${edge.from}-${edge.to}`}
                      d={edgePath(from, to)}
                      fill="none"
                      stroke={edge.unlocked ? 'currentColor' : 'currentColor'}
                      strokeOpacity={edge.unlocked ? 0.35 : 0.15}
                      strokeDasharray={edge.unlocked ? undefined : '4 4'}
                      strokeWidth={1.5}
                      className="text-primary"
                    />
                  );
                })}
              </svg>
              {graph.nodes.map((node) => (
                <TreeCard
                  key={node.id}
                  state={state}
                  node={node}
                  isSelected={selected === node.id}
                  onSelect={setSelected}
                  onHover={setHovered}
                />
              ))}
              {hoveredNode && hoveredNode.id !== selected ? (
                <HoverDetail node={hoveredNode} />
              ) : null}
            </div>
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
        <span className="text-destructive">
          {t(`purchases.requires.${node.parent ?? 'barn'}` as never)}
        </span>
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
              {t('buildings.refund')}
            </button>
          ) : null}
        </>
      )}
    </aside>
  );
}
