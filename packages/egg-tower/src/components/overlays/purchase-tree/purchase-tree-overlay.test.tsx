/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { createInitialState, type GameState } from '#/game';
import { useTreeViewStore } from '#/stores/tree-view';
import { PurchaseTreeOverlay } from './purchase-tree-overlay';

jest.mock('use-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));

function renderTree(
  state: GameState,
  handlers: {
    onBuyStation?: (id: string) => void;
    onRefundPad?: (id: string) => void;
    onClose?: () => void;
  } = {},
) {
  return render(
    <PurchaseTreeOverlay
      state={state}
      onBuyStation={handlers.onBuyStation}
      onRefundPad={handlers.onRefundPad}
      onClose={handlers.onClose ?? (() => {})}
    />,
  );
}

function purchases(
  base: GameState,
  levels: Partial<GameState['purchases']>,
): GameState {
  return { ...base, purchases: { ...base.purchases, ...levels } };
}

describe('PurchaseTreeOverlay', () => {
  beforeEach(() => {
    useTreeViewStore.setState({ scale: null });
  });
  it('renders compact cards with icon, name and next cost', () => {
    renderTree(createInitialState());
    const barn = screen.getByTestId('egg-tower-tree-node-barn');
    expect(barn).toHaveAttribute('data-status', 'available');
    expect(barn).toHaveTextContent('purchases.barn.title');
    // The barn names its price.
    expect(barn.textContent).toMatch(/\$25\.00/);
    // The kitchen is locked behind the barn.
    const kitchen = screen.getByTestId('egg-tower-tree-node-kitchen');
    expect(kitchen).toHaveAttribute('data-status', 'locked');
  });

  it('marks owned and maxed tracks', () => {
    const state = purchases(createInitialState(), {
      well: 1,
      silo: 3,
    });
    renderTree(state);
    expect(screen.getByTestId('egg-tower-tree-node-well')).toHaveAttribute(
      'data-status',
      'maxed',
    );
    expect(screen.getByTestId('egg-tower-tree-node-silo')).toHaveAttribute(
      'data-status',
      'maxed',
    );
  });

  it('shows a hover detail with the description', () => {
    renderTree(createInitialState());
    fireEvent.mouseEnter(screen.getByTestId('egg-tower-tree-node-barn'));
    expect(screen.getByTestId('egg-tower-tree-hover-barn')).toHaveTextContent(
      'purchases.barn.description',
    );
    fireEvent.mouseLeave(screen.getByTestId('egg-tower-tree-node-barn'));
    expect(screen.queryByTestId('egg-tower-tree-hover-barn')).toBeNull();
  });

  it('opens an action card on click and buys through the station path', () => {
    const onBuyStation = jest.fn();
    renderTree(
      {
        ...createInitialState(),
        coins: 500,
        purchases: { ...createInitialState().purchases, barn: 1 },
      },
      { onBuyStation },
    );
    fireEvent.click(screen.getByTestId('egg-tower-tree-node-kitchen'));
    expect(screen.getByTestId('egg-tower-tree-action')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('egg-tower-tree-buy-kitchen'));
    expect(onBuyStation).toHaveBeenCalledWith('upgrade-kitchen');
  });

  it('renders title, cost and level on separate lines', () => {
    renderTree(createInitialState());
    for (const part of ['title', 'cost', 'level']) {
      const el = screen.getByTestId(`egg-tower-tree-${part}-silo`);
      expect(el).toBeInTheDocument();
    }
    // Every card shows a level line, including single-level tracks.
    expect(screen.getByTestId('egg-tower-tree-level-barn')).toHaveTextContent(
      'purchases.tree.level:{"level":0,"max":1}',
    );
    expect(screen.getByTestId('egg-tower-tree-level-silo')).toHaveTextContent(
      'purchases.tree.level:{"level":1,"max":3}',
    );
  });

  it('explains the real gate for a locked node (parent, stat or loans)', () => {
    const base = createInitialState();
    renderTree(base);
    // Fresh farm: the data center is blocked by the barn first.
    fireEvent.mouseEnter(screen.getByTestId('egg-tower-tree-node-data-center'));
    expect(
      screen.getByTestId('egg-tower-tree-hover-data-center'),
    ).toHaveTextContent('purchases.requires.barn');
    fireEvent.mouseLeave(screen.getByTestId('egg-tower-tree-node-data-center'));

    // Harvester: silo is pre-built, so the harvested-wheat stat blocks it.
    fireEvent.mouseEnter(screen.getByTestId('egg-tower-tree-node-harvester'));
    expect(
      screen.getByTestId('egg-tower-tree-hover-harvester'),
    ).toHaveTextContent('purchases.requiresStat');
  });

  it('pans the canvas by dragging the background without selecting a node', () => {
    renderTree(createInitialState());
    const canvas = screen.getByTestId('egg-tower-tree-canvas');
    const viewport = screen.getByTestId('egg-tower-tree-node-barn')
      .parentElement as HTMLElement;
    const before = viewport.style.transform;
    // jsdom has no PointerEvent; dispatch MouseEvent-shaped pointer events.
    const pointer = (type: string, init: MouseEventInit) =>
      fireEvent(canvas, new MouseEvent(type, { bubbles: true, ...init }));
    pointer('pointerdown', { button: 0, clientX: 100, clientY: 100 });
    pointer('pointermove', { clientX: 160, clientY: 140 });
    pointer('pointerup', { clientX: 160, clientY: 140 });
    expect(viewport.style.transform).not.toBe(before);
    expect(screen.queryByTestId('egg-tower-tree-action')).toBeNull();
  });

  it('starts at the fit scale on the first open and remembers later zoom', () => {
    renderTree(createInitialState());
    const viewport = screen.getByTestId('egg-tower-tree-viewport');
    // First open applies a fit scale but does not freeze it until the player zooms.
    expect(viewport.style.transform).toContain('scale(');
    expect(useTreeViewStore.getState().scale).toBeNull();

    const slider = screen.getByTestId('egg-tower-tree-zoom-slider');
    fireEvent.change(slider, { target: { value: '1.5' } });
    expect(viewport.style.transform).toContain('scale(1.5)');
    expect(useTreeViewStore.getState().scale).toBeCloseTo(1.5, 5);
  });

  it('zooms with the wheel anchored at the pointer and clamps the scale', () => {
    renderTree(createInitialState());
    const viewport = screen.getByTestId('egg-tower-tree-viewport');
    const canvas = screen.getByTestId('egg-tower-tree-canvas');
    fireEvent.change(screen.getByTestId('egg-tower-tree-zoom-slider'), {
      target: { value: '1' },
    });
    const before = viewport.style.transform;
    fireEvent.wheel(canvas, { deltaY: -400, clientX: 50, clientY: 50 });
    expect(viewport.style.transform).not.toBe(before);
    // Zoom-in clamped at the maximum.
    for (let i = 0; i < 40; i += 1) {
      fireEvent.wheel(canvas, { deltaY: -400 });
    }
    expect(useTreeViewStore.getState().scale).toBeLessThanOrEqual(2.5);
  });

  it('pinch-zooms with two pointers', () => {
    renderTree(createInitialState());
    const canvas = screen.getByTestId('egg-tower-tree-canvas');
    const viewport = screen.getByTestId('egg-tower-tree-viewport');
    fireEvent.change(screen.getByTestId('egg-tower-tree-zoom-slider'), {
      target: { value: '1' },
    });
    const pointer = (
      type: string,
      pointerId: number,
      clientX: number,
      clientY: number,
    ) => {
      const event = new MouseEvent(type, {
        bubbles: true,
        button: 0,
        clientX,
        clientY,
      });
      Object.defineProperty(event, 'pointerId', { value: pointerId });
      Object.defineProperty(event, 'pointerType', { value: 'touch' });
      fireEvent(canvas, event);
    };
    pointer('pointerdown', 1, 100, 100);
    pointer('pointerdown', 2, 200, 100);
    pointer('pointermove', 1, 50, 100);
    pointer('pointermove', 2, 250, 100);
    pointer('pointerup', 1, 50, 100);
    pointer('pointerup', 2, 250, 100);
    // Distance doubled (100 -> 200), so the scale grew too.
    const match = /scale\(([\d.]+)\)/.exec(viewport.style.transform);
    expect(match).not.toBeNull();
    expect(Number(match?.[1])).toBeGreaterThan(1);
  });

  it('highlights the ancestor connectors when hovering a node', () => {
    renderTree(createInitialState());
    const eggEdge = screen.getByTestId(
      'egg-tower-tree-edge-chicken-area-egg-storage',
    );
    const barnKitchen = screen.getByTestId('egg-tower-tree-edge-barn-kitchen');
    expect(eggEdge).not.toHaveAttribute('data-lineage');

    fireEvent.mouseEnter(screen.getByTestId('egg-tower-tree-node-kitchen'));
    expect(barnKitchen).toHaveAttribute('data-lineage', 'true');
    expect(eggEdge).not.toHaveAttribute('data-lineage');

    fireEvent.mouseLeave(screen.getByTestId('egg-tower-tree-node-kitchen'));
    expect(barnKitchen).not.toHaveAttribute('data-lineage');
  });

  it('lights the full chain from a deep node up to its root', () => {
    renderTree(createInitialState());
    fireEvent.mouseEnter(screen.getByTestId('egg-tower-tree-node-dog'));
    expect(
      screen.getByTestId('egg-tower-tree-edge-dog-house-dog'),
    ).toHaveAttribute('data-lineage', 'true');
  });

  it('fits the whole tree back into view with the fit button', () => {
    renderTree(createInitialState());
    const viewport = screen.getByTestId('egg-tower-tree-viewport');
    fireEvent.change(screen.getByTestId('egg-tower-tree-zoom-slider'), {
      target: { value: '2.2' },
    });
    expect(viewport.style.transform).toContain('scale(2.2)');
    fireEvent.click(screen.getByTestId('egg-tower-tree-fit'));
    expect(viewport.style.transform).not.toContain('scale(2.2)');
  });
});
