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

function renderPanel(state: GameState, onRefundPad?: (id: string) => void) {
  return render(<BuildingsPanel state={state} onRefundPad={onRefundPad} />);
}

describe('BuildingsPanel v5', () => {
  it('renders farm rows with inline upgrade chips and the data center in structures', () => {
    renderPanel(createInitialState());

    expect(screen.getByTestId('egg-tower-barn')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-silo')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-cold-cellar')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-plot-0')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-cows-panel')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-bakery')).toBeInTheDocument();
    expect(
      screen.getByTestId('egg-tower-chip-silo-capacity'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('egg-tower-chip-silo-harvester'),
    ).toBeInTheDocument();

    // Details are collapsed by default.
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
      'buildings.datacenter',
    );
    expect(screen.getByTestId('egg-tower-datacenter')).toHaveTextContent(
      'upgrades.level',
    );
  });

  it('sorts purchasable rows before locked and completed ones', () => {
    const state: GameState = {
      ...createInitialState(),
      buildings: {
        ...createInitialState().buildings,
        barnBuilt: true,
      },
    };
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

  it('shows whole numbers for stock stats and lamp names', () => {
    const base = createInitialState();
    const state: GameState = {
      ...base,
      buildings: {
        ...base.buildings,
        barnBuilt: true,
        coldCellar: true,
        silo: { ...base.buildings.silo, wheat: 8.6327, level: 3 },
        dairy: { ...base.buildings.dairy, built: true, cows: 2, milk: 3 },
      },
      upgrades: { ...base.upgrades, silo: 3 },
      kitchen: { ...base.kitchen, milk: 4.5, cheese: 2.25, cheeseRotten: 1.1 },
    };
    renderPanel(state);
    expect(screen.getByTestId('egg-tower-silo')).toHaveTextContent(
      'upgrades.silo.label',
    );
    expect(screen.getByTestId('egg-tower-silo').textContent).toContain(
      '8 / 36',
    );
    expect(screen.getByTestId('egg-tower-cows-panel')).toHaveTextContent(
      'buildings.cows:{"count":2,"max":4}',
    );
    fireEvent.click(screen.getByTestId('egg-tower-buildings-tab-extras'));
    expect(screen.getByTestId('egg-tower-lamp-0')).toHaveTextContent(
      'station.lamps.marketStand',
    );
    expect(screen.getByTestId('egg-tower-lamps-count')).toHaveTextContent(
      'buildings.lampsCount',
    );
  });

  it('shows cows and capacity in the cattle-area section', () => {
    const base = createInitialState();
    const state = {
      ...base,
      buildings: {
        ...base.buildings,
        dairy: { ...base.buildings.dairy, built: true, cows: 2 },
      },
    };
    renderPanel(state);

    expect(screen.getByTestId('egg-tower-cows-panel')).toHaveTextContent(
      'buildings.cows',
    );
    expect(
      screen.getByTestId('egg-tower-chip-milk-storage-1'),
    ).toBeInTheDocument();
  });

  it('renders refund buttons for partially banked pads only when wired', () => {
    const base = createInitialState();
    const state = {
      ...base,
      purchaseBanks: {
        'upgrade-harvester': 12,
        'lamp-0': 20,
        'well-irrigation': 15,
        'egg-storage-1': 9,
      },
      buildings: { ...base.buildings, chickenArea: true },
    };
    const onRefundPad = jest.fn();
    const { rerender } = renderPanel(state);
    expect(
      screen.queryByTestId('egg-tower-refund-upgrade-harvester'),
    ).toBeNull();

    rerender(<BuildingsPanel state={state} onRefundPad={onRefundPad} />);
    // Refunds live in the collapsed details; expand each card.
    fireEvent.click(screen.getByTestId('egg-tower-buildings-tab-structures'));
    fireEvent.click(screen.getByTestId('egg-tower-well-details-toggle'));
    fireEvent.click(screen.getByTestId('egg-tower-refund-well-irrigation'));
    expect(onRefundPad).toHaveBeenCalledWith('well-irrigation');

    fireEvent.click(screen.getByTestId('egg-tower-buildings-tab-extras'));
    fireEvent.click(screen.getByTestId('egg-tower-lamp-0-details-toggle'));
    fireEvent.click(screen.getByTestId('egg-tower-refund-lamp-0'));
    expect(onRefundPad).toHaveBeenCalledWith('lamp-0');
  });
});
