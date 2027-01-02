import type { GameState } from '#/game/types';
import {
  getPurchaseCost,
  getPurchaseMaxLevel,
  PURCHASE_DEFINITIONS,
  PURCHASE_ORDER,
  type PurchaseId,
  type PurchaseRequirement,
} from './registry';
import {
  hasNextLevel,
  isPurchaseUnlocked,
  type PurchaseStatus,
} from './selectors';

/** One node in the purchase tree graph, already placed radially. */
export interface PurchaseTreeNode {
  id: PurchaseId;
  /** Requirement parent (tree parent), or null for a root track. */
  parent: PurchaseId | null;
  /** Level currently owned (0 = unowned). */
  level: number;
  maxLevel: number;
  /** Cost of the next level, or null when maxed / not purchasable. */
  nextCost: number | null;
  /** Compact state shown on the card. */
  status: NodeStatus;
  /** Distance from the hub, in rings: roots are 1, children increment. */
  ring: number;
  /** Angle around the hub in radians. */
  angle: number;
  /** Card top-left position in graph space (before pan/translation). */
  x: number;
  y: number;
}

/** One connector between a parent node and a child node. */
export interface PurchaseTreeEdge {
  from: PurchaseId;
  to: PurchaseId;
  /** False when the child's requirement on the parent is not met yet. */
  unlocked: boolean;
}

export interface PurchaseTreeGraph {
  nodes: PurchaseTreeNode[];
  edges: PurchaseTreeEdge[];
  /** Bounding box of the laid-out graph in graph space. */
  extent: { width: number; height: number };
  /** Hub position (graph-space centre all radial edges radiate from). */
  hub: { x: number; y: number };
}

export type NodeStatus = PurchaseStatus;

/** Card footprint used by the radial layout; keep in sync with the overlay. */
export const TREE_CARD = { width: 168, height: 92 } as const;
// Adjacent rings keep a full card-width gap so a child directly below its
// parent (same angle) can never overlap it.
const RING_GAP = 184;
const HUB_PADDING = 60;

/** The single requirement node that parents a track, if it has one. */
export function getRequirementsParent(id: PurchaseId): PurchaseId | null {
  for (const requirement of PURCHASE_DEFINITIONS[id].requires) {
    if (requirement.node) {
      return requirement.node;
    }
  }
  return null;
}

/** Requirement edges derived from the registry, nothing hand-maintained. */
function collectEdges(state: GameState): PurchaseTreeEdge[] {
  const edges: PurchaseTreeEdge[] = [];
  for (const id of PURCHASE_ORDER) {
    for (const requirement of PURCHASE_DEFINITIONS[id].requires) {
      if (!requirement.node) continue;
      edges.push({
        from: requirement.node,
        to: id,
        unlocked: isPurchaseUnlocked(state, id),
      });
    }
  }
  return edges;
}

/**
 * The first unmet requirement of a track's next level, or null when unlocked.
 * Used by the tree card and hover/action card as the gate reason.
 */
export function getUnmetRequirement(
  state: Pick<GameState, 'purchases' | 'stats' | 'loans'>,
  id: PurchaseId,
): PurchaseRequirement | null {
  if (isPurchaseUnlocked(state, id)) {
    return null;
  }
  for (const requirement of PURCHASE_DEFINITIONS[id].requires) {
    if (requirement.node) {
      if (state.purchases[requirement.node] < (requirement.minLevel ?? 1)) {
        return requirement;
      }
    } else if (requirement.stat) {
      if (state.stats[requirement.stat] < (requirement.target ?? 0)) {
        return requirement;
      }
    } else if (requirement.loansPaidOff) {
      return requirement;
    }
  }
  return PURCHASE_DEFINITIONS[id].requires[0] ?? null;
}

/**
 * Radial tidy-tree layout: roots land on ring 1, each child one ring further
 * out, and every subtree gets an angular slice proportional to its leaf count
 * so siblings never collide. Deterministic in `PURCHASE_ORDER`.
 */
export function layoutPurchaseTree(state: GameState): PurchaseTreeGraph {
  const edges = collectEdges(state);
  const children = new Map<PurchaseId, PurchaseId[]>();
  const parents = new Map<PurchaseId, PurchaseId[]>();
  for (const edge of edges) {
    children.set(edge.from, [...(children.get(edge.from) ?? []), edge.to]);
    parents.set(edge.to, [...(parents.get(edge.to) ?? []), edge.from]);
  }

  const depth = new Map<PurchaseId, number>();
  const depthOf = (id: PurchaseId, seen = new Set<PurchaseId>()): number => {
    const cached = depth.get(id);
    if (cached !== undefined) return cached;
    if (seen.has(id)) return 1;
    seen.add(id);
    const parentList = parents.get(id) ?? [];
    const value =
      parentList.length === 0
        ? 1
        : Math.max(...parentList.map((parent) => depthOf(parent, seen))) + 1;
    depth.set(id, value);
    return value;
  };

  const leaves = new Map<PurchaseId, number>();
  const leafCount = (id: PurchaseId, seen = new Set<PurchaseId>()): number => {
    const cached = leaves.get(id);
    if (cached !== undefined) return cached;
    if (seen.has(id)) return 1;
    seen.add(id);
    const childList = children.get(id) ?? [];
    const value =
      childList.length === 0
        ? 1
        : childList.reduce((sum, child) => sum + leafCount(child, seen), 0);
    leaves.set(id, value);
    return value;
  };

  const roots = PURCHASE_ORDER.filter(
    (id) => (parents.get(id) ?? []).length === 0,
  );
  const angles = new Map<PurchaseId, number>();
  const totalLeaves = roots.reduce((sum, root) => sum + leafCount(root), 0);
  let cursor = -Math.PI / 2;
  const place = (id: PurchaseId, sliceStart: number, sliceEnd: number) => {
    angles.set(id, (sliceStart + sliceEnd) / 2);
    const childList = children.get(id) ?? [];
    const childLeaves = childList.reduce(
      (sum, child) => sum + leafCount(child),
      0,
    );
    let childCursor = sliceStart;
    for (const child of childList) {
      const span = ((sliceEnd - sliceStart) * leafCount(child)) / childLeaves;
      place(child, childCursor, childCursor + span);
      childCursor += span;
    }
  };
  for (const root of roots) {
    const span = (Math.PI * 2 * leafCount(root)) / totalLeaves;
    place(root, cursor, cursor + span);
    cursor += span;
  }
  // Orphaned cyclic nodes (should never happen) still land on the outer ring.
  for (const id of PURCHASE_ORDER) {
    if (!angles.has(id)) angles.set(id, 0);
  }

  // Ring radius grows with depth and is widened when a ring is crowded.
  const ringCounts = new Map<number, number>();
  const ringOf = new Map<PurchaseId, number>();
  for (const id of PURCHASE_ORDER) {
    const ring = depthOf(id);
    ringOf.set(id, ring);
    ringCounts.set(ring, (ringCounts.get(ring) ?? 0) + 1);
  }
  const ringRadius = new Map<number, number>();
  const maxRing = Math.max(...ringOf.values());
  let extra = 0;
  for (let ring = 1; ring <= maxRing; ring += 1) {
    const count = ringCounts.get(ring) ?? 0;
    // A crowded ring needs enough circumference for its cards; the extra
    // padding accumulates so outer rings can never sit inside inner ones.
    const needed = Math.max(
      Math.ceil((count * (TREE_CARD.width + 28)) / (Math.PI * 2)),
      TREE_CARD.height + 24,
    );
    extra = Math.max(extra, needed);
    ringRadius.set(ring, HUB_PADDING + ring * RING_GAP + extra);
  }

  const rawNodes = PURCHASE_ORDER.map((id) => {
    const ring = ringOf.get(id) ?? 1;
    const angle = angles.get(id) ?? 0;
    const radius = ringRadius.get(ring) ?? HUB_PADDING + ring * RING_GAP;
    return {
      id,
      ring,
      angle,
      cx: Math.cos(angle) * radius,
      cy: Math.sin(angle) * radius,
    };
  });

  // Shift every card into positive graph space and find the hub.
  const minX =
    Math.min(...rawNodes.map((node) => node.cx)) - TREE_CARD.width / 2;
  const minY =
    Math.min(...rawNodes.map((node) => node.cy)) - TREE_CARD.height / 2;
  const shiftX = -minX + HUB_PADDING;
  const shiftY = -minY + HUB_PADDING;
  const nodes: PurchaseTreeNode[] = rawNodes.map((node) => ({
    id: node.id,
    parent: getRequirementsParent(node.id),
    level: state.purchases[node.id],
    maxLevel: getPurchaseMaxLevel(node.id),
    nextCost: hasNextLevel(state, node.id)
      ? getPurchaseCost(node.id, state.purchases[node.id])
      : null,
    status: nodeStatus(state, node.id),
    ring: node.ring,
    angle: node.angle,
    x: node.cx - TREE_CARD.width / 2 + shiftX,
    y: node.cy - TREE_CARD.height / 2 + shiftY,
  }));
  const maxX =
    Math.max(...rawNodes.map((node) => node.cx)) + TREE_CARD.width / 2;
  const maxY =
    Math.max(...rawNodes.map((node) => node.cy)) + TREE_CARD.height / 2;
  return {
    nodes,
    edges,
    extent: {
      width: maxX - minX + HUB_PADDING * 2,
      height: maxY - minY + HUB_PADDING * 2,
    },
    hub: { x: shiftX, y: shiftY },
  };
}

/** Pad/station id that sells the next level of a track. */
export function purchaseStationIdFor(
  id: PurchaseId,
  currentLevel: number,
): string {
  const next = currentLevel + 1;
  switch (id) {
    case 'silo':
      return 'upgrade-silo';
    case 'harvester':
      return 'upgrade-harvester';
    case 'kitchen':
      return 'upgrade-kitchen';
    case 'cold-cellar':
      return next === 1 ? 'cold-cellar' : 'upgrade-coldCellar';
    case 'chicken-area':
      return next === 1 ? 'chicken-area' : 'upgrade-coop';
    case 'egg-storage':
      return `egg-storage-${next}`;
    case 'bread-storage':
      return `bread-storage-${next}`;
    case 'milk-storage':
      return `milk-storage-${next}`;
    case 'well':
      return 'well-irrigation';
    case 'barn':
      return 'barn-plot';
    case 'data-center':
      return currentLevel < 1 ? 'data-center' : 'datacenter-block';
    default:
      return id;
  }
}

/** Compact card status for a track: maxed, locked, owned or available. */
export function nodeStatus(state: GameState, id: PurchaseId): NodeStatus {
  if (!hasNextLevel(state, id)) {
    return 'maxed';
  }
  if (!isPurchaseUnlocked(state, id)) {
    return 'locked';
  }
  return state.purchases[id] >= 1 ? 'owned' : 'available';
}
