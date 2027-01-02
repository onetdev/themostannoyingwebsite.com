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

const NODE_W = TREE_CARD.width;
const NODE_H = TREE_CARD.height;
const PAD = 40;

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
 * Smooth radial connector: leaves the parent card edge heading toward the
 * child, so edges fan out from the ring without sharp elbows.
 */
function edgePath(
  from: PurchaseTreeNode,
  to: PurchaseTreeNode,
  hub: { x: number; y: number },
): string {
  const a = { x: from.x + NODE_W / 2, y: from.y + NODE_H / 2 };
  const b = { x: to.x + NODE_W / 2, y: to.y + NODE_H / 2 };
  const control = (point: { x: number; y: number }) => ({
    x: hub.x + (point.x - hub.x) * 0.72,
    y: hub.y + (point.y - hub.y) * 0.72,
  });
  const c1 = control(a);
  const c2 = control(b);
  return `M ${a.x} ${a.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.x} ${b.y}`;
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

/**
 * Full-frame radial purchase tree: the game area between the HUD bars, panned
 * by dragging the background. Cards stay compact; hover reveals details and a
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
  const canvasRef = useRef<HTMLDivElement>(null);

  // Centre the graph on first open so small trees sit in the middle.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    setOffset({
      x: Math.max(PAD, (el.clientWidth - graph.extent.width) / 2),
      y: Math.max(PAD, (el.clientHeight - graph.extent.height) / 2),
    });
  }, [graph.extent.height, graph.extent.width]);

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
          <div
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            data-testid="egg-tower-tree-canvas"
            className="relative min-h-0 flex-1 cursor-grab touch-none overflow-hidden select-none active:cursor-grabbing"
          >
            <div
              className="absolute origin-top-left"
              style={{
                transform: `translate(${offset.x}px, ${offset.y}px)`,
                width: graph.extent.width,
                height: graph.extent.height,
              }}
            >
              <svg
                aria-hidden
                className="pointer-events-none absolute inset-0"
                width={graph.extent.width}
                height={graph.extent.height}
              >
                {graph.edges.map((edge) => {
                  const from = byId.get(edge.from);
                  const to = byId.get(edge.to);
                  if (!from || !to) return null;
                  return (
                    <path
                      key={`${edge.from}-${edge.to}`}
                      d={edgePath(from, to, graph.hub)}
                      fill="none"
                      stroke="currentColor"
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
