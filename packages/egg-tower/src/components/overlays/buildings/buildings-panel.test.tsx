/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { createInitialState, type GameState } from '#/game';
import { BuildingsPanel } from './buildings-panel';

jest.mock('use-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));

function renderPanel(
  state: GameState,
  onRefundPad?: (id: string) => void,
  onBuyStation: (id: string) => void = () => {},
) {
  return render(
    <BuildingsPanel
      state={state}
      onBuyStation={onBuyStation}
      onRefundPad={onRefundPad}
    />,
  );
}

function purchases(
  base: GameState,
  levels: Partial<GameState['purchases']>,
): GameState {
  return { ...base, purchases: { ...base.purchases, ...levels } };
}

describe('BuildingsPanel', () => {
  it('renders one card per purchase track, with the level pill', () => {
    renderPanel(createInitialState());

    expect(screen.getByTestId('egg-tower-barn')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-silo')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-cold-cellar')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-plot-0')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-cows-panel')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-bakery')).toBeInTheDocument();

    // The level pill is shown next to the title for multi-level tracks.
    expect(screen.getByTestId('egg-tower-silo')).toHaveTextContent(
      'upgrades.level:{"level":1,"max":3}',
    );
    // Child tracks render as nested chips on their parent card.
    expect(
      screen.getByTestId('egg-tower-barn-child-kitchen'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('egg-tower-silo-child-harvester'),
    ).toBeInTheDocument();

    // Details are collapsed by default and the gate reason appears expanded.
    expect(screen.queryByTestId('egg-tower-barn-details')).toBeNull();
    fireEvent.click(screen.getByTestId('egg-tower-barn-details-toggle'));
    expect(screen.getByTestId('egg-tower-barn-details')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('egg-tower-buildings-tab-structures'));
    expect(screen.getByTestId('egg-tower-well')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-dog-house')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-pier')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-duck')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-fish')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-trash-panel')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-datacenter')).toHaveTextContent(
      'purchases.data-center.title',
    );
    expect(screen.getByTestId('egg-tower-datacenter')).toHaveTextContent(
      'upgrades.level',
    );
  });

  it('sorts purchasable rows before locked and completed ones', () => {
    const state = purchases(createInitialState(), { barn: 1 });
    renderPanel(state);
    const ids = [
      'egg-tower-barn',
      'egg-tower-silo',
      'egg-tower-cold-cellar',
      'egg-tower-plot-0',
      'egg-tower-cows-panel',
      'egg-tower-bakery',
    ];
    const statuses = ids.map(
      (id) => screen.getByTestId(id).getAttribute('data-status') ?? '',
    );
    const rank = { purchasable: 0, locked: 1, complete: 2 } as Record<
      string,
      number
    >;
    const ranks = statuses.map((status) => rank[status] ?? 0);
    expect([...ranks].sort((a, b) => a - b)).toEqual(ranks);
  });

  it('shows the next-level effect delta and gate reason', () => {
    const base = createInitialState();
    const state = purchases(base, { barn: 1 });
    renderPanel(state);
    // Silo Lv 1 -> Lv 2 raises capacity to 24.
    expect(screen.getByTestId('egg-tower-silo')).toHaveTextContent(
      'purchases.nextEffect:{"effect":"24"}',
    );

    // The cold cellar is unlocked by the barn; expand to see its buy action.
    fireEvent.click(screen.getByTestId('egg-tower-cold-cellar-details-toggle'));
    expect(screen.getByTestId('egg-tower-buy-cold-cellar')).toBeInTheDocument();
  });

  it('shows the gate reason instead of a buy button for locked tracks', () => {
    renderPanel(createInitialState());
    fireEvent.click(screen.getByTestId('egg-tower-cold-cellar-details-toggle'));
    expect(screen.getByTestId('egg-tower-cold-cellar-gate')).toHaveTextContent(
      'purchases.requires.barn',
    );
    expect(screen.queryByTestId('egg-tower-buy-cold-cellar')).toBeNull();
  });

  it('shows the trash level and lamp names', () => {
    const base = createInitialState();
    const state = purchases(base, { trash: 3 });
    renderPanel(state);
    fireEvent.click(screen.getByTestId('egg-tower-buildings-tab-structures'));
    expect(screen.getByTestId('egg-tower-trash-panel')).toHaveTextContent(
      'upgrades.level:{"level":3,"max":3}',
    );
    fireEvent.click(screen.getByTestId('egg-tower-buildings-tab-extras'));
    expect(screen.getByTestId('egg-tower-lamp-0')).toHaveTextContent(
      'station.lamps.marketStand',
    );
    expect(screen.getByTestId('egg-tower-lamps-count')).toHaveTextContent(
      'buildings.lampsCount',
    );
  });

  it('renders refund buttons for partially banked pads only when wired', () => {
    const base = createInitialState();
    const state = purchases(base, { barn: 1 });
    const banked: GameState = {
      ...state,
      purchaseBanks: {
        silo: 12,
        'lamp-0': 20,
        well: 15,
        'egg-storage': 9,
      },
    };
    const onRefundPad = jest.fn();
    const { rerender } = renderPanel(banked);
    fireEvent.click(screen.getByTestId('egg-tower-silo-details-toggle'));
    expect(screen.queryByTestId('egg-tower-silo-refund')).toBeNull();

    // Same expanded card, now wired: the refund button appears in place.
    rerender(
      <BuildingsPanel
        state={banked}
        onBuyStation={() => {}}
        onRefundPad={onRefundPad}
      />,
    );
    fireEvent.click(screen.getByTestId('egg-tower-silo-refund'));
    expect(onRefundPad).toHaveBeenCalledWith('silo');

    fireEvent.click(screen.getByTestId('egg-tower-buildings-tab-structures'));
    fireEvent.click(screen.getByTestId('egg-tower-well-details-toggle'));
    fireEvent.click(screen.getByTestId('egg-tower-well-refund'));
    expect(onRefundPad).toHaveBeenCalledWith('well');
    expect(onRefundPad).toHaveBeenCalledTimes(2);
  });
});
