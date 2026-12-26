/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { createInitialState, type GameState } from '../../game';
import { BuildingsPanel } from './buildings-panel';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));

function renderPanel(state: GameState, onRefundPad?: (id: string) => void) {
  return render(<BuildingsPanel state={state} onRefundPad={onRefundPad} />);
}

describe('BuildingsPanel v4', () => {
  it('shows a single coop, the six new upgrade tracks and the data center', () => {
    renderPanel(createInitialState());

    expect(screen.getByTestId('egg-tower-plot-0')).toBeInTheDocument();
    expect(screen.queryByTestId('egg-tower-plot-1')).toBeNull();
    expect(screen.queryByTestId('egg-tower-upgrade-queue')).toBeNull();
    expect(screen.queryByTestId('egg-tower-upgrade-marketing')).toBeNull();
    for (const id of [
      'kitchen',
      'coldCellar',
      'coop',
      'silo',
      'harvester',
      'trash',
    ]) {
      expect(screen.getByTestId(`egg-tower-upgrade-${id}`)).toBeInTheDocument();
    }
    expect(screen.queryByTestId('egg-tower-upgrade-worker')).toBeNull();
    expect(screen.queryByTestId('egg-tower-upgrade-market')).toBeNull();
    expect(screen.getByTestId('egg-tower-datacenter')).toBeInTheDocument();
  });

  it('lists the one-time buildings and the trash can', () => {
    const base = createInitialState();
    renderPanel({
      ...base,
      buildings: { ...base.buildings, barnBuilt: true },
    });

    expect(screen.getByTestId('egg-tower-cold-cellar')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-well')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-dog-house')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-pier')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-duck')).toHaveTextContent(
      'buildings.duck',
    );
    expect(screen.getByTestId('egg-tower-fish')).toHaveTextContent(
      'buildings.fish',
    );
    expect(screen.getByTestId('egg-tower-trash-panel')).toHaveTextContent(
      'buildings.trashLevel:{"level":1}',
    );
    expect(screen.getByTestId('egg-tower-trash-panel')).toHaveTextContent(
      'buildings.trashUnits:{"units":0,"capacity":5}',
    );
  });

  it('shows the marketing campaign section with its countdown', () => {
    const state = { ...createInitialState(), marketingRemaining: 45 };
    renderPanel(state);

    expect(screen.getByTestId('egg-tower-marketing-panel')).toHaveTextContent(
      'buildings.marketingActive:{"seconds":45}',
    );
  });

  it('lists all eight lamp posts and counts the owned ones', () => {
    const base = createInitialState();
    const lamps = base.lamps.map((_value, index) => index < 3);
    renderPanel({ ...base, lamps });

    expect(screen.getByTestId('egg-tower-lamps-count')).toHaveTextContent(
      'buildings.lampsCount:{"owned":3,"total":8}',
    );
    for (let index = 0; index < 8; index += 1) {
      expect(screen.getByTestId(`egg-tower-lamp-${index}`)).toBeInTheDocument();
    }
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
      'buildings.cows:{"count":2,"max":4}',
    );
    expect(screen.getByTestId('egg-tower-milk-storage')).toBeInTheDocument();
  });

  it('does not show the bread storage section before the bakery is built', () => {
    renderPanel(createInitialState());

    expect(screen.queryByTestId('egg-tower-bread-storage')).toBeNull();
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
    const harvesterRefund = screen.getByTestId(
      'egg-tower-refund-upgrade-harvester',
    );
    expect(harvesterRefund).toBeInTheDocument();
    expect(
      screen.getByTestId('egg-tower-banked-upgrade-harvester'),
    ).toHaveTextContent('buildings.banked');
    expect(screen.getByTestId('egg-tower-refund-lamp-0')).toBeInTheDocument();
    expect(
      screen.getByTestId('egg-tower-refund-well-irrigation'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('egg-tower-refund-egg-storage-1'),
    ).toBeInTheDocument();

    fireEvent.click(harvesterRefund);
    expect(onRefundPad).toHaveBeenCalledWith('upgrade-harvester');
    fireEvent.click(screen.getByTestId('egg-tower-refund-lamp-0'));
    expect(onRefundPad).toHaveBeenCalledWith('lamp-0');
    fireEvent.click(screen.getByTestId('egg-tower-refund-well-irrigation'));
    expect(onRefundPad).toHaveBeenCalledWith('well-irrigation');
  });
});
