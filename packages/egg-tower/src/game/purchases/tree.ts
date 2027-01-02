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
export const TREE_CARD = { width: 156, height: 68 } as const;
/** Smallest gap kept between two card boxes and between the hub and ring 1. */
const CARD_GAP = 12;
const RING_START = 70;
const HUB_PADDING = 16;
/**
 * Every card's centre is snapped onto this grid (card + gap), so columns and
 * rows line up across rings even though the rings themselves are round.
 */
const GRID_STEP_X = TREE_CARD.width + CARD_GAP;
const GRID_STEP_Y = TREE_CARD.height + CARD_GAP;

function snapToGrid(value: number, step: number): number {
  return Math.round(value / step) * step;
}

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

/** Axis-aligned card box for a node centre at (cx, cy). */
function boxAt(cx: number, cy: number) {
  return {
    minX: cx - TREE_CARD.width / 2,
    maxX: cx + TREE_CARD.width / 2,
    minY: cy - TREE_CARD.height / 2,
    maxY: cy + TREE_CARD.height / 2,
  };
}

function boxesOverlap(
  a: ReturnType<typeof boxAt>,
  b: ReturnType<typeof boxAt>,
): boolean {
  return (
    a.minX < b.maxX + CARD_GAP &&
    a.maxX > b.minX - CARD_GAP &&
    a.minY < b.maxY + CARD_GAP &&
    a.maxY > b.minY - CARD_GAP
  );
}

/**
 * Radial tidy-tree layout with a tight collision pass: leaves share the
 * circle evenly in DFS order, parents sit at the midpoint of their subtree's
 * leaves, and each ring's radius grows to the smallest value where none of its
 * cards overlap any card placed so far. Deterministic in `PURCHASE_ORDER`.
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

  const roots = PURCHASE_ORDER.filter(
    (id) => (parents.get(id) ?? []).length === 0,
  );

  // Leaves in DFS order get equal angle slots around the circle.
  const leafAngles: number[] = [];
  const leafIndex = new Map<PurchaseId, number[]>();
  const visitLeaves = (id: PurchaseId, seen: Set<PurchaseId>) => {
    if (seen.has(id)) return;
    seen.add(id);
    const childList = children.get(id) ?? [];
    if (childList.length === 0) {
      leafIndex.set(id, [leafAngles.length]);
      leafAngles.push(leafAngles.length);
      return;
    }
    const indices: number[] = [];
    for (const child of childList) {
      visitLeaves(child, seen);
      indices.push(...(leafIndex.get(child) ?? []));
    }
    leafIndex.set(id, indices);
  };
  const seen = new Set<PurchaseId>();
  for (const root of roots) visitLeaves(root, seen);
  for (const id of PURCHASE_ORDER) visitLeaves(id, seen);

  const totalLeaves = Math.max(1, leafAngles.length);
  const slotAngle = (index: number) =>
    -Math.PI / 2 + ((index + 0.5) * Math.PI * 2) / totalLeaves;
  const angles = new Map<PurchaseId, number>();
  for (const id of PURCHASE_ORDER) {
    const indices = leafIndex.get(id);
    if (!indices || indices.length === 0) {
      angles.set(id, 0);
      continue;
    }
    const first = Math.min(...indices);
    const last = Math.max(...indices);
    // Midpoint between the first and last leaf of the subtree, wrapping at 2π.
    const mid = (slotAngle(first) + slotAngle(last)) / 2;
    angles.set(id, indices.length === 1 ? slotAngle(first) : mid);
  }

  const ringOf = new Map<PurchaseId, number>();
  for (const id of PURCHASE_ORDER) ringOf.set(id, depthOf(id));
  const maxRing = Math.max(...ringOf.values(), 1);

  // Place rings inner to outer; each node starts just outside its parent and
  // is pushed outward only as far as needed to clear already-placed cards.
  const placed: { id: PurchaseId; cx: number; cy: number }[] = [];
  const radii = new Map<PurchaseId, number>();
  const boxFor = (r: number, angle: number) =>
    boxAt(Math.cos(angle) * r, Math.sin(angle) * r);
  const clears = (r: number, angle: number) => {
    const box = boxFor(r, angle);
    return placed.every((other) => {
      const otherBox = boxAt(other.cx, other.cy);
      return !boxesOverlap(box, otherBox);
    });
  };
  for (let ring = 1; ring <= maxRing; ring += 1) {
    for (const id of PURCHASE_ORDER) {
      if ((ringOf.get(id) ?? 1) !== ring) continue;
      const angle = angles.get(id) ?? 0;
      const parent = getRequirementsParent(id);
      const parentRadius = parent ? (radii.get(parent) ?? RING_START) : 0;
      let radius = Math.max(
        RING_START,
        parentRadius + TREE_CARD.height + CARD_GAP,
      );
      while (!clears(radius, angle)) radius += 2;
      radii.set(id, radius);
      placed.push({
        id,
        cx: Math.cos(angle) * radius,
        cy: Math.sin(angle) * radius,
      });
    }
  }

  // Snap every centre onto the card grid, then push snapped cards outward
  // along their own radial direction until no two grid cells collide.
  const snapped = placed.map((node) => ({
    ...node,
    cx: snapToGrid(node.cx, GRID_STEP_X),
    cy: snapToGrid(node.cy, GRID_STEP_Y),
  }));
  const cellOf = (cx: number, cy: number) =>
    `${Math.round(cx / GRID_STEP_X)}:${Math.round(cy / GRID_STEP_Y)}`;
  const occupied = new Map<string, PurchaseId>();
  for (const node of snapped) {
    const angle = angles.get(node.id) ?? 0;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let cx = node.cx;
    let cy = node.cy;
    let guard = 0;
    while (occupied.has(cellOf(cx, cy)) && guard < 200) {
      cx += dx * GRID_STEP_X;
      cy += dy * GRID_STEP_Y;
      guard += 1;
    }
    occupied.set(cellOf(cx, cy), node.id);
    node.cx = cx;
    node.cy = cy;
  }

  // Normalise so every card sits inside positive graph space.
  const rawNodes = PURCHASE_ORDER.map((id) => {
    const entry = snapped.find((node) => node.id === id);
    return {
      id,
      ring: ringOf.get(id) ?? 1,
      angle: angles.get(id) ?? 0,
      cx: entry?.cx ?? 0,
      cy: entry?.cy ?? 0,
    };
  });
  const minX =
    Math.min(...rawNodes.map((node) => node.cx)) - TREE_CARD.width / 2;
  const minY =
    Math.min(...rawNodes.map((node) => node.cy)) - TREE_CARD.height / 2;
  // Snap the shift to whole grid steps so card centres stay on the grid.
  const shiftX = Math.ceil((-minX + HUB_PADDING) / GRID_STEP_X) * GRID_STEP_X;
  const shiftY = Math.ceil((-minY + HUB_PADDING) / GRID_STEP_Y) * GRID_STEP_Y;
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
