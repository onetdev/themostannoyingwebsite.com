import type { GameState } from '#/game/types';
import {
  getPurchaseCost,
  getPurchaseMaxLevel,
  PURCHASE_DEFINITIONS,
  PURCHASE_ORDER,
  type PurchaseId,
} from './registry';
import {
  hasNextLevel,
  isPurchaseUnlocked,
  type PurchaseStatus,
} from './selectors';

/** One node in the purchase tree graph. */
export interface PurchaseTreeNode {
  id: PurchaseId;
  /** Display parent: the track this one hangs off in the graph. */
  parent: PurchaseId | null;
  /** Level currently owned (0 = unowned). */
  level: number;
  maxLevel: number;
  /** Cost of the next level, or null when maxed / not purchasable. */
  nextCost: number | null;
  /** Compact state shown on the card. */
  status: NodeStatus;
  /** Display column and row assigned by the layout pass. */
  column: number;
  row: number;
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
}

export type NodeStatus = PurchaseStatus;

/**
 * Display parent for each track. Graph edges follow these plus every explicit
 * `requires` edge so the visual tree matches what actually gates a purchase.
 */
const DISPLAY_PARENT: Partial<Record<PurchaseId, PurchaseId>> = {
  kitchen: 'barn',
  'cold-cellar': 'barn',
  bakery: 'barn',
  'cattle-area': 'barn',
  harvester: 'silo',
  'egg-storage': 'chicken-area',
  'bread-storage': 'bakery',
  'milk-storage': 'cattle-area',
  dog: 'dog-house',
};

export function getDisplayParent(id: PurchaseId): PurchaseId | null {
  return DISPLAY_PARENT[id] ?? null;
}

/** Edges from every node's requirement parents and display parent. */
function collectEdges(state: GameState): PurchaseTreeEdge[] {
  const edges: PurchaseTreeEdge[] = [];
  const seen = new Set<string>();
  const add = (from: PurchaseId, to: PurchaseId, unlocked: boolean) => {
    const key = `${from}->${to}`;
    if (seen.has(key) || from === to) return;
    seen.add(key);
    edges.push({ from, to, unlocked });
  };
  for (const id of PURCHASE_ORDER) {
    const parent = getDisplayParent(id);
    if (parent) {
      add(parent, id, isPurchaseUnlocked(state, id));
    }
    for (const requirement of PURCHASE_DEFINITIONS[id].requires) {
      if (requirement.node) {
        add(requirement.node, id, isPurchaseUnlocked(state, id));
      }
    }
  }
  return edges;
}

/**
 * Layered tree layout. Columns are requirement depth from a root; rows are
 * assigned by a depth-first walk over roots in registry order so every child
 * sits next to its parent. Deterministic, so the tree only rearranges when
 * the registry changes, never between renders.
 */
export function layoutPurchaseTree(state: GameState): PurchaseTreeGraph {
  const edges = collectEdges(state);
  const parents = new Map<PurchaseId, PurchaseId[]>();
  const children = new Map<PurchaseId, PurchaseId[]>();
  for (const edge of edges) {
    const parentList = parents.get(edge.to) ?? [];
    parentList.push(edge.from);
    parents.set(edge.to, parentList);
    const childList = children.get(edge.from) ?? [];
    childList.push(edge.to);
    children.set(edge.from, childList);
  }

  const depth = new Map<PurchaseId, number>();
  const visiting = new Set<PurchaseId>();
  const resolveDepth = (id: PurchaseId): number => {
    const cached = depth.get(id);
    if (cached !== undefined) return cached;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const parentList = parents.get(id) ?? [];
    const next =
      parentList.length === 0
        ? 0
        : Math.max(...parentList.map((parent) => resolveDepth(parent) + 1));
    visiting.delete(id);
    depth.set(id, next);
    return next;
  };

  const rows = new Map<PurchaseId, number>();
  let rowCursor = 0;
  const visit = (id: PurchaseId, seen: Set<PurchaseId>) => {
    if (seen.has(id)) return;
    seen.add(id);
    if (!rows.has(id)) {
      rows.set(id, rowCursor);
      rowCursor += 1;
    }
    for (const child of children.get(id) ?? []) {
      visit(child, seen);
    }
  };
  const seen = new Set<PurchaseId>();
  for (const id of PURCHASE_ORDER) {
    if ((parents.get(id) ?? []).length === 0) {
      visit(id, seen);
    }
  }
  // Cycles (should never happen) still get a row so no node is dropped.
  for (const id of PURCHASE_ORDER) {
    visit(id, seen);
  }

  const nodes: PurchaseTreeNode[] = PURCHASE_ORDER.map((id) => ({
    id,
    parent: getDisplayParent(id),
    level: state.purchases[id],
    maxLevel: getPurchaseMaxLevel(id),
    nextCost: hasNextLevel(state, id)
      ? getPurchaseCost(id, state.purchases[id])
      : null,
    status: nodeStatus(state, id),
    column: resolveDepth(id),
    row: rows.get(id) ?? 0,
  }));

  return { nodes, edges };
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
