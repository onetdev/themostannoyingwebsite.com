/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { createInitialState, type GameState } from '#/game';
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
});
