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

/** One node in the purchase tree graph, laid out in columns. */
export interface PurchaseTreeNode {
  id: PurchaseId;
  /** Requirement parent (tree parent), or null for a root / standalone track. */
  parent: PurchaseId | null;
  /** Level currently owned (0 = unowned). */
  level: number;
  maxLevel: number;
  /** Cost of the next level, or null when maxed / not purchasable. */
  nextCost: number | null;
  /** Compact state shown on the card. */
  status: NodeStatus;
  /**
   * Requirement depth: 0 for roots and standalone tracks (a standalone track
   * is also a root but has no children), children one column to the right.
   */
  column: number;
  /** Row within the column, counted from the top of the graph. */
  row: number;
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
  /** Only standalone tracks exist as their own columns; kept for loaders. */
  hub: { x: number; y: number };
}

export type NodeStatus = PurchaseStatus;

/** Card footprint used by the column layout; keep in sync with the overlay. */
export const TREE_CARD = { width: 176, height: 84 } as const;
const CARD_GAP_X = 56;
const CARD_GAP_Y = 14;
const PADDING = 24;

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
 * Used by the tree card and hover detail as the gate reason.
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
 * Column-based fork layout. Requirement trees grow left to right, one column
 * per requirement depth. Leaves take consecutive rows in DFS order and a
 * parent is centred on its children, so forks look like a tidy bracket.
 * Tracks with no requirement edges at all (standalone items) are grouped into
 * the leftmost column. Deterministic in `PURCHASE_ORDER`.
 */
export function layoutPurchaseTree(state: GameState): PurchaseTreeGraph {
  const edges = collectEdges(state);
  const children = new Map<PurchaseId, PurchaseId[]>();
  const parents = new Map<PurchaseId, PurchaseId[]>();
  for (const edge of edges) {
    children.set(edge.from, [...(children.get(edge.from) ?? []), edge.to]);
    parents.set(edge.to, [...(parents.get(edge.to) ?? []), edge.from]);
  }

  const roots = PURCHASE_ORDER.filter(
    (id) => (parents.get(id) ?? []).length === 0,
  );
  const familyRoots = roots.filter((id) => (children.get(id) ?? []).length > 0);
  const standaloneRoots = roots.filter(
    (id) => (children.get(id) ?? []).length === 0,
  );

  // Rows are measured in leaf slots: leaves get the next free slot, a parent
  // is centred between its first and last child.
  const rowOf = new Map<PurchaseId, number>();
  const columnOf = new Map<PurchaseId, number>();
  let nextRow = 0;
  const assign = (
    id: PurchaseId,
    column: number,
    seen = new Set<PurchaseId>(),
  ): number => {
    if (seen.has(id)) return nextRow;
    seen.add(id);
    columnOf.set(id, column);
    const childList = children.get(id) ?? [];
    if (childList.length === 0) {
      const row = nextRow;
      nextRow += 1;
      rowOf.set(id, row);
      return row;
    }
    const childRows: number[] = [];
    for (const child of childList) {
      childRows.push(assign(child, column + 1, seen));
    }
    const row = (Math.min(...childRows) + Math.max(...childRows)) / 2;
    rowOf.set(id, row);
    return row;
  };

  for (const root of familyRoots) {
    assign(root, 0);
  }

  // Standalone items group into the leftmost column; fork trees shift right
  // of it when present, so both never share rows by accident.
  const hasStandalone = standaloneRoots.length > 0;
  const forkColumnOffset = hasStandalone ? 1 : 0;
  const standaloneRowOf = new Map<PurchaseId, number>();
  standaloneRoots.forEach((id, index) => {
    standaloneRowOf.set(id, index);
  });

  const gridStepX = TREE_CARD.width + CARD_GAP_X;
  const gridStepY = TREE_CARD.height + CARD_GAP_Y;

  // Rows start as centred leaf slots; round to the grid and push down any
  // same-column collision so every card lands on an integer grid row.
  const columnRows = new Map<number, { id: PurchaseId; row: number }[]>();
  for (const id of PURCHASE_ORDER) {
    const isStandalone = hasStandalone && standaloneRoots.includes(id);
    const column = isStandalone
      ? 0
      : (columnOf.get(id) ?? 0) + forkColumnOffset;
    const rawRow = isStandalone
      ? (standaloneRowOf.get(id) ?? 0)
      : (rowOf.get(id) ?? 0);
    const list = columnRows.get(column) ?? [];
    list.push({ id, row: Math.round(rawRow) });
    columnRows.set(column, list);
  }
  const finalRow = new Map<PurchaseId, number>();
  for (const entries of columnRows.values()) {
    entries.sort((a, b) => a.row - b.row);
    let previous = -1;
    for (const entry of entries) {
      const row = Math.max(entry.row, previous + 1);
      finalRow.set(entry.id, row);
      previous = row;
    }
  }

  const nodes: PurchaseTreeNode[] = PURCHASE_ORDER.map((id) => {
    const isStandalone = hasStandalone && standaloneRoots.includes(id);
    const column = isStandalone
      ? 0
      : (columnOf.get(id) ?? 0) + forkColumnOffset;
    const row = finalRow.get(id) ?? 0;
    return {
      id,
      parent: getRequirementsParent(id),
      level: state.purchases[id],
      maxLevel: getPurchaseMaxLevel(id),
      nextCost: hasNextLevel(state, id)
        ? getPurchaseCost(id, state.purchases[id])
        : null,
      status: nodeStatus(state, id),
      column,
      row,
      x: PADDING + column * gridStepX,
      y: PADDING + row * gridStepY,
    };
  });

  const maxX = Math.max(...nodes.map((n) => n.x + TREE_CARD.width));
  const maxY = Math.max(...nodes.map((n) => n.y + TREE_CARD.height));
  return {
    nodes,
    edges,
    extent: { width: maxX + PADDING, height: maxY + PADDING },
    // Kept in the type for older callers; the column layout has no hub.
    hub: { x: PADDING, y: PADDING },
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
