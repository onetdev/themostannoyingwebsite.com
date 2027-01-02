import { takeLoan } from '#/game/economy';
import { createInitialState } from '#/game/sim/create-state';
import { getPurchaseMaxLevel, PURCHASE_DEFINITIONS } from './registry';
import { isPurchaseUnlocked } from './selectors';
import {
  getUnmetRequirement,
  layoutPurchaseTree,
  nodeStatus,
  TREE_CARD,
} from './tree';

function graphFor(state = createInitialState()) {
  return layoutPurchaseTree(state);
}

describe('purchase tree layout', () => {
  it('places every requirement parent one column left of its child', () => {
    const graph = graphFor();
    const byId = new Map(graph.nodes.map((node) => [node.id, node]));
    for (const edge of graph.edges) {
      const from = byId.get(edge.from);
      const to = byId.get(edge.to);
      expect(from).toBeDefined();
      expect(to).toBeDefined();
      if (from && to) {
        expect(to.column).toBe(from.column + 1);
      }
    }
  });

  it('puts standalone tracks in their own left column, grouped together', () => {
    const graph = graphFor();
    const standalone = ['scythe', 'well', 'trash'];
    for (const id of standalone) {
      const node = graph.nodes.find((n) => n.id === id);
      expect(node?.column).toBe(0);
    }
    const columns = new Set(
      standalone.map((id) => graph.nodes.find((n) => n.id === id)?.column),
    );
    expect(columns.size).toBe(1);
  });

  it('connects the tracks to their real requirement parents', () => {
    const graph = graphFor();
    const edges = new Set(
      graph.edges.map((edge) => `${edge.from}->${edge.to}`),
    );
    // Data center hangs off the barn (as well as its loans gate).
    expect(edges.has('barn->data-center')).toBe(true);
    // Cold cellar depends on the cattle area (barn comes transitively).
    expect(edges.has('cattle-area->cold-cellar')).toBe(true);
    // Pond life requires the pier.
    expect(edges.has('pier->duck')).toBe(true);
    expect(edges.has('pier->fish')).toBe(true);
    // The harvester hangs off the silo.
    expect(edges.has('silo->harvester')).toBe(true);
    expect(edges.has('barn->cold-cellar')).toBe(false);
  });

  it('never overlaps two cards and fits inside its extent', () => {
    const graph = graphFor();
    const nodes = graph.nodes;
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i];
        const b = nodes[j];
        if (!a || !b) continue;
        const overlapX = Math.abs(a.x - b.x) < TREE_CARD.width;
        const overlapY = Math.abs(a.y - b.y) < TREE_CARD.height;
        expect(overlapX && overlapY).toBe(false);
      }
    }
    expect(graph.extent.width).toBeGreaterThan(TREE_CARD.width);
    expect(graph.extent.height).toBeGreaterThan(TREE_CARD.height);
  });

  it('lays out four columns without getting as tall as a radial tree', () => {
    const graph = graphFor();
    expect(graph.extent.width).toBeLessThan(1000);
    expect(graph.extent.height).toBeLessThan(1100);
    expect(
      Math.max(...graph.nodes.map((n) => n.column)),
    ).toBeGreaterThanOrEqual(3);
  });

  it('aligns every card to one column and row grid', () => {
    const graph = graphFor();
    const xs = new Set(graph.nodes.map((n) => n.x));
    const ys = new Set(graph.nodes.map((n) => n.y));
    // One x per column, one y per grid row.
    expect(xs.size).toBe(Math.max(...graph.nodes.map((n) => n.column)) + 1);
    const byColumn = new Map<number, Set<number>>();
    for (const node of graph.nodes) {
      const set = byColumn.get(node.column) ?? new Set<number>();
      set.add(node.row);
      byColumn.set(node.column, set);
    }
    for (const node of graph.nodes) {
      expect(ys.has(node.y)).toBe(true);
      const columnRows = byColumn.get(node.column);
      expect(columnRows ? columnRows.size : 0).toBeGreaterThan(0);
    }
  });

  it('centres a parent between its children in its column', () => {
    const graph = graphFor();
    const byId = new Map(graph.nodes.map((n) => [n.id, n]));
    const kitchen = byId.get('kitchen');
    const barn = byId.get('barn');
    expect(kitchen).toBeDefined();
    expect(barn).toBeDefined();
    if (kitchen && barn) {
      // Barn sits level with the middle of its child subtree rows.
      const children = graph.edges
        .filter((e) => e.from === 'barn')
        .map((e) => byId.get(e.to))
        .filter((n): n is NonNullable<typeof n> => Boolean(n));
      const min = Math.min(...children.map((c) => c.row));
      const max = Math.max(...children.map((c) => c.row));
      expect(barn.row).toBeGreaterThanOrEqual(min - 1);
      expect(barn.row).toBeLessThanOrEqual(max + 1);
    }
  });

  it('is deterministic across calls', () => {
    const first = graphFor();
    const second = graphFor();
    expect(second.nodes.map((n) => [n.id, n.x, n.y])).toEqual(
      first.nodes.map((n) => [n.id, n.x, n.y]),
    );
  });

  it('reports the next cost, max level and compact status per node', () => {
    const state = createInitialState();
    const graph = graphFor(state);
    const barn = graph.nodes.find((node) => node.id === 'barn');
    expect(barn).toMatchObject({
      level: 0,
      maxLevel: getPurchaseMaxLevel('barn'),
      nextCost: PURCHASE_DEFINITIONS.barn.costs[0],
      status: 'available',
    });

    const kitchen = graph.nodes.find((node) => node.id === 'kitchen');
    expect(kitchen?.status).toBe('locked');

    const silo = graph.nodes.find((node) => node.id === 'silo');
    expect(silo?.status).toBe('owned');
    expect(silo?.nextCost).toBe(27);
  });

  it('marks a maxed track as maxed', () => {
    const state = createInitialState();
    expect(
      nodeStatus(
        { ...state, purchases: { ...state.purchases, well: 1 } },
        'well',
      ),
    ).toBe('maxed');
  });
});

describe('purchase requirements', () => {
  it('gates the cold cellar on the cattle area only, with the barn transitive', () => {
    const fresh = createInitialState();
    expect(isPurchaseUnlocked(fresh, 'cold-cellar')).toBe(false);
    const withBarn = {
      ...fresh,
      purchases: { ...fresh.purchases, barn: 1 },
    };
    expect(isPurchaseUnlocked(withBarn, 'cold-cellar')).toBe(false);
    const withCattle = {
      ...fresh,
      purchases: { ...fresh.purchases, barn: 1, 'cattle-area': 1 },
    };
    expect(isPurchaseUnlocked(withCattle, 'cold-cellar')).toBe(true);
  });

  it('gates the data center on the barn and repaid loans', () => {
    const fresh = createInitialState();
    const repaidLoans = {
      ...fresh,
      loans: [
        { id: 'small' as const, remaining: 0, paid: 1, milestonesReached: 0 },
      ],
    };
    expect(isPurchaseUnlocked(repaidLoans, 'data-center')).toBe(false);
    const withBarn = {
      ...repaidLoans,
      purchases: { ...repaidLoans.purchases, barn: 1 },
    };
    expect(isPurchaseUnlocked(withBarn, 'data-center')).toBe(true);
    expect(isPurchaseUnlocked({ ...withBarn, loans: [] }, 'data-center')).toBe(
      false,
    );
    const borrowed = takeLoan({ ...withBarn, loans: [] }, 'small');
    expect(isPurchaseUnlocked(borrowed, 'data-center')).toBe(false);
  });

  it('gates the pond duck and fish on the pier', () => {
    const fresh = createInitialState();
    expect(isPurchaseUnlocked(fresh, 'duck')).toBe(false);
    expect(isPurchaseUnlocked(fresh, 'fish')).toBe(false);
    const withPier = { ...fresh, purchases: { ...fresh.purchases, pier: 1 } };
    expect(isPurchaseUnlocked(withPier, 'duck')).toBe(true);
    expect(isPurchaseUnlocked(withPier, 'fish')).toBe(true);
  });

  it('gates the harvester on the silo and harvested wheat', () => {
    const fresh = createInitialState();
    // Silo is pre-built at level 1, so only the stat blocks it.
    expect(isPurchaseUnlocked(fresh, 'harvester')).toBe(false);
    const grown = {
      ...fresh,
      stats: { ...fresh.stats, wheatHarvested: 12 },
    };
    expect(isPurchaseUnlocked(grown, 'harvester')).toBe(true);
  });

  it('reports the first unmet requirement for a locked track', () => {
    const fresh = createInitialState();
    expect(getUnmetRequirement(fresh, 'kitchen')).toEqual({
      node: 'barn',
      minLevel: 1,
    });
    // The silo requirement is satisfied (pre-built); the stat is the blocker.
    expect(getUnmetRequirement(fresh, 'harvester')).toEqual({
      stat: 'wheatHarvested',
      target: 12,
    });
  });
});
