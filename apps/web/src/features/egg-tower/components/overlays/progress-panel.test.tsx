/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { createInitialState } from '../../game';
import {
  FateBar,
  formatElapsed,
  MilkStatTiles,
  ProgressPanel,
  toChartData,
} from './progress-panel';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));

const initialProgress = createInitialState();

describe('Egg Tower progress panel history', () => {
  it('formats elapsed simulation time as mm:ss', () => {
    expect(formatElapsed(0)).toBe('00:00');
    expect(formatElapsed(65)).toBe('01:05');
    expect(formatElapsed(3600)).toBe('60:00');
  });

  it('shows the collecting state until the first minute completes', () => {
    render(<ProgressPanel state={initialProgress} />);

    expect(screen.getByTestId('egg-tower-progress-history')).toHaveTextContent(
      'progress.chartCollecting',
    );
    expect(screen.queryByTestId('egg-tower-progress-chart')).toBeNull();
  });

  it('draws the cumulative history once two samples exist', () => {
    const state = {
      ...initialProgress,
      elapsed: 120,
      statsHistory: [
        {
          at: 0,
          eggsLaid: 0,
          eggsCollected: 0,
          eggsCooked: 0,
          eggsSold: 0,
          milkProduced: 0,
          milkCollected: 0,
          milkChurned: 0,
          milkSold: 0,
        },
        {
          at: 60,
          eggsLaid: 12,
          eggsCollected: 10,
          eggsCooked: 6,
          eggsSold: 4,
          milkProduced: 2,
          milkCollected: 2,
          milkChurned: 1,
          milkSold: 1,
        },
        {
          at: 120,
          eggsLaid: 30,
          eggsCollected: 25,
          eggsCooked: 18,
          eggsSold: 12,
          milkProduced: 6,
          milkCollected: 5,
          milkChurned: 3,
          milkSold: 2,
        },
      ],
    };
    render(<ProgressPanel state={state} />);

    const chart = screen.getByTestId('egg-tower-progress-chart');
    expect(chart).toBeInTheDocument();
    expect(chart.querySelectorAll('.recharts-line-curve')).toHaveLength(4);
    const milkChart = screen.getByTestId('egg-tower-progress-milk-chart');
    expect(milkChart.querySelectorAll('.recharts-line-curve')).toHaveLength(4);
    expect(screen.getByTestId('egg-tower-progress-history')).toHaveTextContent(
      'progress.chartRange:{"from":"00:00","to":"02:00"}',
    );
    expect(screen.getAllByText('progress.eggsLaid').length).toBeGreaterThan(0);
    expect(screen.getAllByText('progress.eggsSold').length).toBeGreaterThan(0);
    expect(
      screen.getByTestId('egg-tower-progress-milk-chart'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('egg-tower-progress-milk-funnel'),
    ).toBeInTheDocument();
  });

  it('defaults milk series to zero on egg-only history', () => {
    const state = {
      ...initialProgress,
      statsHistory: [
        {
          at: 0,
          eggsLaid: 0,
          eggsCollected: 0,
          eggsCooked: 0,
          eggsSold: 0,
          milkProduced: 0,
          milkCollected: 0,
          milkChurned: 0,
          milkSold: 0,
        },
        {
          at: 60,
          eggsLaid: 5,
          eggsCollected: 4,
          eggsCooked: 2,
          eggsSold: 1,
          milkProduced: 0,
          milkCollected: 0,
          milkChurned: 0,
          milkSold: 0,
        },
      ],
    };
    render(<ProgressPanel state={state} />);

    const milkFunnel = screen.getByTestId('egg-tower-progress-milk-funnel');
    expect(milkFunnel).toHaveTextContent('progress.milkProduced');
    expect(milkFunnel).toHaveTextContent('0');
  });

  it('maps milk fields from history samples when present', () => {
    const samples = [
      {
        at: 0,
        eggsLaid: 0,
        eggsCollected: 0,
        eggsCooked: 0,
        eggsSold: 0,
        milkProduced: 0,
        milkCollected: 0,
        milkChurned: 0,
        milkSold: 0,
      },
      {
        at: 60,
        eggsLaid: 5,
        eggsCollected: 4,
        eggsCooked: 2,
        eggsSold: 1,
        milkProduced: 6,
        milkCollected: 5,
        milkChurned: 3,
        milkSold: 2,
      },
    ];
    expect(toChartData(samples)).toEqual([
      { ...samples[0], label: '00:00' },
      { ...samples[1], label: '01:00' },
    ]);

    const state = {
      ...initialProgress,
      statsHistory: samples,
    } as unknown as typeof initialProgress;
    render(<ProgressPanel state={state} />);

    expect(screen.getAllByText('progress.milkProduced').length).toBeGreaterThan(
      0,
    );
    expect(screen.getAllByText('progress.milkSold').length).toBeGreaterThan(0);
    expect(
      screen.getByTestId('egg-tower-progress-milk-chart'),
    ).toBeInTheDocument();
  });

  it('renders milk production stat tiles with zero defaults', () => {
    render(<MilkStatTiles state={initialProgress} />);

    expect(
      screen.getByTestId('egg-tower-milk-stat-milkProduced'),
    ).toHaveTextContent('progress.milkProduced');
    expect(
      screen.getByTestId('egg-tower-milk-stat-milkCollected'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('egg-tower-milk-stat-milkChurned'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('egg-tower-milk-stat-milkSold'),
    ).toHaveTextContent('0');
  });

  it('renders milk tile values from game stats', () => {
    const state = {
      ...initialProgress,
      stats: {
        ...initialProgress.stats,
        milkProduced: 40,
        milkCollected: 35,
        milkChurned: 20,
        milkSold: 14,
      },
    };
    render(<MilkStatTiles state={state} />);

    expect(
      screen.getByTestId('egg-tower-milk-stat-milkProduced'),
    ).toHaveTextContent('40');
    expect(
      screen.getByTestId('egg-tower-milk-stat-milkSold'),
    ).toHaveTextContent('14');
  });

  it('lists fresh eggs in the fate legend alongside sold, cooked and spoiled', () => {
    const state = {
      ...initialProgress,
      stats: {
        ...initialProgress.stats,
        eggsLaid: 100,
        eggsCooked: 60,
        eggsSold: 80,
        eggsRotten: 5,
        eggsTrashed: 3,
      },
    };
    render(<FateBar state={state} />);

    const fate = screen.getByTestId('egg-tower-progress-fate');
    expect(fate).toHaveTextContent('progress.fateSold:{"value":80}');
    expect(fate).toHaveTextContent('progress.fateCooked:{"value":60}');
    expect(fate).toHaveTextContent('progress.fateSpoiled:{"value":8}');
    // sold=80, cookedUnsold=0, spoiled=8 -> fresh=12% of 100 laid = 12 fresh.
    expect(fate).toHaveTextContent('progress.fateFresh:{"value":12}');
  });
});
