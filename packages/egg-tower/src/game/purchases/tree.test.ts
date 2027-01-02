import { createInitialState } from '#/game/sim/create-state';
import {
  getPurchaseMaxLevel,
  PURCHASE_DEFINITIONS,
  PURCHASE_ORDER,
} from './registry';
import { layoutPurchaseTree, nodeStatus } from './tree';

describe('purchase tree layout', () => {
  it('places every requirement parent in a lower column than its child', () => {
    const graph = layoutPurchaseTree(createInitialState());
    const byId = new Map(graph.nodes.map((node) => [node.id, node]));
    for (const edge of graph.edges) {
      const from = byId.get(edge.from);
      const to = byId.get(edge.to);
      expect(from).toBeDefined();
      expect(to).toBeDefined();
      if (from && to) {
        expect(to.column).toBeGreaterThan(from.column);
      }
    }
  });

  it('assigns a unique row to every node and keeps each child next to its parent', () => {
    const graph = layoutPurchaseTree(createInitialState());
    const rows = graph.nodes.map((node) => node.row);
    expect(new Set(rows).size).toBe(PURCHASE_ORDER.length);

    const byId = new Map(graph.nodes.map((node) => [node.id, node]));
    for (const edge of graph.edges) {
      const from = byId.get(edge.from);
      const to = byId.get(edge.to);
      if (!from || !to) continue;
      // The subtree walk visits the child immediately after its parent's
      // previous descendants, so a child never lands before its parent.
      expect(to.row).toBeGreaterThan(from.row);
    }
  });

  it('reports the next cost, max level and compact status per node', () => {
    const state = createInitialState();
    const graph = layoutPurchaseTree(state);
    const barn = graph.nodes.find((node) => node.id === 'barn');
    expect(barn).toMatchObject({
      level: 0,
      maxLevel: getPurchaseMaxLevel('barn'),
      nextCost: PURCHASE_DEFINITIONS.barn.costs[0],
      status: 'available',
    });

    const kitchen = graph.nodes.find((node) => node.id === 'kitchen');
    // The kitchen is locked behind the barn.
    expect(kitchen?.status).toBe('locked');

    const silo = graph.nodes.find((node) => node.id === 'silo');
    // The silo is pre-built and still has a next level.
    expect(silo?.status).toBe('owned');
    expect(silo?.nextCost).toBe(27);
  });

  it('marks a maxed track as maxed', () => {
    const state = createInitialState();
    const graph = layoutPurchaseTree(state);
    const well = graph.nodes.find((node) => node.id === 'well');
    expect(well?.status).toBe('available');
    expect(
      nodeStatus(
        { ...state, purchases: { ...state.purchases, well: 1 } },
        'well',
      ),
    ).toBe('maxed');
  });
});
