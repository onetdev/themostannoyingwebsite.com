'use client';

import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@maw/ui-lib/chart';
import { useTranslations } from 'next-intl';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import type { StatSnapshot } from '../../game';
import type { PanelProps } from './shared';

const FUNNEL_ROWS = [
  { key: 'eggsLaid', tone: 'bg-primary' },
  { key: 'eggsCollected', tone: 'bg-info' },
  { key: 'eggsCooked', tone: 'bg-tertiary' },
  { key: 'eggsSold', tone: 'bg-success' },
] as const;

const MILK_ROWS = [
  { key: 'milkProduced', tone: 'bg-primary', textTone: 'text-primary' },
  { key: 'milkCollected', tone: 'bg-info', textTone: 'text-info' },
  { key: 'milkChurned', tone: 'bg-tertiary', textTone: 'text-tertiary' },
  { key: 'milkSold', tone: 'bg-success', textTone: 'text-success' },
] as const;

export function formatElapsed(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const remainder = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

export function toChartData(history: readonly StatSnapshot[]) {
  return history.map((sample) => ({
    ...sample,
    label: formatElapsed(sample.at),
  }));
}

type FunnelRow = {
  readonly key:
    | (typeof FUNNEL_ROWS)[number]['key']
    | (typeof MILK_ROWS)[number]['key'];
  readonly tone: string;
};

interface StatFunnelProps {
  rows: readonly FunnelRow[];
  valueAt: (key: FunnelRow['key']) => number;
  testId: string;
  label: string;
}

function StatFunnel({ rows, valueAt, testId, label }: StatFunnelProps) {
  const t = useTranslations('eggTower');
  const firstRow = rows[0];
  const peak = Math.max(1, firstRow ? valueAt(firstRow.key) : 1);

  return (
    <div
      className="flex flex-col gap-2"
      data-testid={testId}
      role="img"
      aria-label={label}
    >
      {rows.map(({ key, tone }) => {
        const value = valueAt(key);
        const percent = Math.min(100, (value / peak) * 100);
        return (
          <div key={key} className="flex items-center gap-2">
            <span className="text-muted-foreground w-16 shrink-0 truncate text-[11px] sm:w-24 sm:text-xs">
              {t(`progress.${key}`)}
            </span>
            <span className="bg-muted relative h-4 flex-1 overflow-hidden rounded-md">
              <span
                className={`${tone} absolute inset-y-0 left-0 rounded-md transition-[width]`}
                style={{ width: `${percent}%` }}
              />
            </span>
            <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums">
              {value}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function FunnelBars({ state }: PanelProps) {
  const t = useTranslations('eggTower');

  return (
    <StatFunnel
      rows={FUNNEL_ROWS}
      valueAt={(key) => state.stats[key]}
      testId="egg-tower-progress-funnel"
      label={t('progress.funnelLabel')}
    />
  );
}

export function MilkFunnelBars({ state }: PanelProps) {
  const t = useTranslations('eggTower');

  return (
    <StatFunnel
      rows={MILK_ROWS}
      valueAt={(key) => state.stats[key]}
      testId="egg-tower-progress-milk-funnel"
      label={t('progress.milkFunnelLabel')}
    />
  );
}

export function FateBar({ state }: PanelProps) {
  const t = useTranslations('eggTower');
  const laid = Math.max(1, state.stats.eggsLaid);
  const soldPercent = Math.min(100, (state.stats.eggsSold / laid) * 100);
  const cookedUnsold = Math.max(
    0,
    Math.min(
      state.stats.eggsCooked - state.stats.eggsSold,
      laid - state.stats.eggsSold,
    ),
  );
  const cookedPercent = Math.min(
    100 - soldPercent,
    (cookedUnsold / laid) * 100,
  );
  const spoiledPercent = Math.min(
    100 - soldPercent - cookedPercent,
    ((state.stats.eggsRotten + state.stats.eggsTrashed) / laid) * 100,
  );
  const freshPercent = Math.max(
    0,
    100 - soldPercent - cookedPercent - spoiledPercent,
  );
  const freshCount = Math.round((freshPercent / 100) * state.stats.eggsLaid);
  const segments = [
    { key: 'sold', tone: 'bg-success', value: soldPercent },
    { key: 'cooked', tone: 'bg-tertiary', value: cookedPercent },
    { key: 'spoiled', tone: 'bg-error', value: spoiledPercent },
    { key: 'fresh', tone: 'bg-muted-foreground/40', value: freshPercent },
  ];

  return (
    <div
      className="flex flex-col gap-1.5"
      data-testid="egg-tower-progress-fate"
    >
      <span className="text-xs font-medium">{t('progress.fateTitle')}</span>
      <div
        className="bg-muted flex h-3 w-full overflow-hidden rounded-full"
        role="img"
        aria-label={t('progress.fateLabel')}
      >
        {segments.map((segment) => (
          <span
            key={segment.key}
            className={segment.tone}
            style={{ width: `${segment.value}%` }}
          />
        ))}
      </div>
      <div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
        <span>{t('progress.fateSold', { value: state.stats.eggsSold })}</span>
        <span>
          {t('progress.fateCooked', { value: state.stats.eggsCooked })}
        </span>
        <span>
          {t('progress.fateSpoiled', {
            value: state.stats.eggsRotten + state.stats.eggsTrashed,
          })}
        </span>
        <span>{t('progress.fateFresh', { value: freshCount })}</span>
      </div>
    </div>
  );
}

export function StatTiles({ state }: PanelProps) {
  const t = useTranslations('eggTower');
  const tiles = [
    {
      key: 'customersServed',
      value: state.stats.customersServed,
      tone: 'text-info',
    },
    {
      key: 'eggsRotten',
      value: state.stats.eggsRotten,
      tone: 'text-error',
    },
    {
      key: 'eggsTrashed',
      value: state.stats.eggsTrashed,
      tone: 'text-warning',
    },
    {
      key: 'customersExploded',
      value: state.stats.customersExploded,
      tone: 'text-destructive',
    },
    {
      key: 'eggsShipped',
      value: state.stats.eggsShipped,
      tone: 'text-info',
    },
    {
      key: 'truckTrips',
      value: state.stats.truckTrips,
      tone: 'text-info',
    },
  ] as const;

  return (
    <div className="grid grid-cols-2 gap-2">
      {tiles.map((tile) => (
        <div
          key={tile.key}
          className="border-border flex flex-col gap-0.5 rounded-lg border p-2.5"
          data-testid={`egg-tower-stat-${tile.key}`}
        >
          <span className="text-muted-foreground text-[11px]">
            {t(`progress.${tile.key}` as const)}
          </span>
          <span className={`text-lg font-semibold tabular-nums ${tile.tone}`}>
            {tile.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export function MilkStatTiles({ state }: PanelProps) {
  const t = useTranslations('eggTower');

  return (
    <div
      className="grid grid-cols-2 gap-2"
      data-testid="egg-tower-progress-milk-stats"
    >
      {MILK_ROWS.map(({ key, textTone }) => (
        <div
          key={key}
          className="border-border flex flex-col gap-0.5 rounded-lg border p-2.5"
          data-testid={`egg-tower-milk-stat-${key}`}
        >
          <span className="text-muted-foreground text-[11px]">
            {t(`progress.${key}`)}
          </span>
          <span className={`text-lg font-semibold tabular-nums ${textTone}`}>
            {state.stats[key]}
          </span>
        </div>
      ))}
    </div>
  );
}

interface HistoryChartProps {
  config: ChartConfig;
  keys: readonly string[];
  data: ReturnType<typeof toChartData>;
  testId: string;
  label: string;
}

function HistoryChart({
  config,
  keys,
  data,
  testId,
  label,
}: HistoryChartProps) {
  return (
    <ChartContainer
      config={config}
      className="h-[220px] w-full"
      data-testid={testId}
      role="img"
      aria-label={label}
    >
      <LineChart data={data} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={24}
        />
        <YAxis
          width={36}
          tickLine={false}
          axisLine={false}
          allowDecimals={false}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        {keys.map((key) => (
          <Line
            key={key}
            dataKey={key}
            type="monotone"
            stroke={`var(--color-${key})`}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ChartContainer>
  );
}

export function ProgressionChart({
  history,
}: {
  history: readonly StatSnapshot[];
}) {
  const t = useTranslations('eggTower');
  const hasTrend = history.length >= 2;
  const chartData = toChartData(history);
  const earliest = history[0]?.at ?? 0;
  const latest = history[history.length - 1]?.at ?? earliest;
  const rangeLabel = t('progress.chartRange', {
    from: formatElapsed(earliest),
    to: formatElapsed(latest),
  });

  const config = {
    eggsLaid: {
      label: t('progress.eggsLaid'),
      color: 'var(--chart-1)',
    },
    eggsCollected: {
      label: t('progress.eggsCollected'),
      color: 'var(--chart-2)',
    },
    eggsCooked: {
      label: t('progress.eggsCooked'),
      color: 'var(--chart-3)',
    },
    eggsSold: {
      label: t('progress.eggsSold'),
      color: 'var(--chart-4)',
    },
  } satisfies ChartConfig;
  const milkConfig = {
    milkProduced: {
      label: t('progress.milkProduced'),
      color: 'var(--chart-1)',
    },
    milkCollected: {
      label: t('progress.milkCollected'),
      color: 'var(--chart-2)',
    },
    milkChurned: {
      label: t('progress.milkChurned'),
      color: 'var(--chart-3)',
    },
    milkSold: {
      label: t('progress.milkSold'),
      color: 'var(--chart-4)',
    },
  } satisfies ChartConfig;

  return (
    <div
      className="flex flex-col gap-2"
      data-testid="egg-tower-progress-history"
    >
      <p className="text-muted-foreground text-[11px]">
        {hasTrend ? rangeLabel : t('progress.chartCollecting')}
      </p>
      {hasTrend ? (
        <div
          className="flex flex-col gap-3"
          data-testid="egg-tower-progress-charts"
        >
          <HistoryChart
            config={config}
            keys={FUNNEL_ROWS.map(({ key }) => key)}
            data={chartData}
            testId="egg-tower-progress-chart"
            label={t('progress.chartLabel')}
          />
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium">
              {t('progress.milkHistoryTitle')}
            </span>
            <HistoryChart
              config={milkConfig}
              keys={MILK_ROWS.map(({ key }) => key)}
              data={chartData}
              testId="egg-tower-progress-milk-chart"
              label={t('progress.milkChartLabel')}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ProgressPanel({ state }: PanelProps) {
  const t = useTranslations('eggTower');
  const history = state.statsHistory ?? [];

  return (
    <div className="flex flex-col gap-4 text-xs">
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('progress.historyTitle')}</h3>
        <ProgressionChart history={history} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('progress.funnelTitle')}</h3>
        <FunnelBars state={state} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          {t('progress.milkFunnelTitle')}
        </h3>
        <MilkFunnelBars state={state} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('progress.fateTitle')}</h3>
        <FateBar state={state} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          {t('progress.milkStatsTitle')}
        </h3>
        <MilkStatTiles state={state} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('progress.moreStats')}</h3>
        <StatTiles state={state} />
      </section>
    </div>
  );
}
