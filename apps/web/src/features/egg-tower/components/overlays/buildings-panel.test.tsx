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
  it('shows a single coop, no queue/marketing upgrade rows and the data center', () => {
    renderPanel(createInitialState());

    expect(screen.getByTestId('egg-tower-plot-0')).toBeInTheDocument();
    expect(screen.queryByTestId('egg-tower-plot-1')).toBeNull();
    expect(screen.queryByTestId('egg-tower-plot-2')).toBeNull();
    expect(screen.queryByTestId('egg-tower-upgrade-queue')).toBeNull();
    expect(screen.queryByTestId('egg-tower-upgrade-marketing')).toBeNull();
    expect(screen.getByTestId('egg-tower-upgrade-worker')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-upgrade-dairy')).toBeInTheDocument();
    expect(screen.getByTestId('egg-tower-skyscraper')).toBeInTheDocument();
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

  it('shows cows and max cows in the dairy section', () => {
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
  });

  it('renders refund buttons for partially banked pads only when wired', () => {
    const base = createInitialState();
    const state = {
      ...base,
      purchaseBanks: { 'upgrade-worker': 12, 'lamp-0': 20 },
      coops: base.coops.map((coop) => ({ ...coop, quotaBank: 8 })),
    };
    const onRefundPad = jest.fn();
    const { rerender } = renderPanel(state);
    expect(screen.queryByTestId('egg-tower-refund-upgrade-worker')).toBeNull();

    rerender(<BuildingsPanel state={state} onRefundPad={onRefundPad} />);
    const workerRefund = screen.getByTestId('egg-tower-refund-upgrade-worker');
    expect(workerRefund).toBeInTheDocument();
    expect(
      screen.getByTestId('egg-tower-banked-upgrade-worker'),
    ).toHaveTextContent('buildings.banked');
    expect(screen.getByTestId('egg-tower-refund-lamp-0')).toBeInTheDocument();
    expect(
      screen.getByTestId('egg-tower-refund-coop-0-quota'),
    ).toBeInTheDocument();

    fireEvent.click(workerRefund);
    expect(onRefundPad).toHaveBeenCalledWith('upgrade-worker');
    fireEvent.click(screen.getByTestId('egg-tower-refund-lamp-0'));
    expect(onRefundPad).toHaveBeenCalledWith('lamp-0');
  });
});
