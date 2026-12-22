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

export function formatElapsed(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const remainder = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

function toChartData(history: readonly StatSnapshot[]) {
  return history.map((sample) => ({
    ...sample,
    label: formatElapsed(sample.at),
  }));
}

export function FunnelBars({ state }: PanelProps) {
  const t = useTranslations('eggTower');
  const peak = Math.max(1, state.stats.eggsLaid);

  return (
    <div
      className="flex flex-col gap-2"
      data-testid="egg-tower-progress-funnel"
      role="img"
      aria-label={t('progress.funnelLabel')}
    >
      {FUNNEL_ROWS.map(({ key, tone }) => {
        const value = state.stats[key];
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

  return (
    <div
      className="flex flex-col gap-2"
      data-testid="egg-tower-progress-history"
    >
      <p className="text-muted-foreground text-[11px]">
        {hasTrend ? rangeLabel : t('progress.chartCollecting')}
      </p>
      {hasTrend ? (
        <ChartContainer
          config={config}
          className="h-[220px] w-full"
          data-testid="egg-tower-progress-chart"
          role="img"
          aria-label={t('progress.chartLabel')}
        >
          <LineChart data={chartData} accessibilityLayer>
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
            {FUNNEL_ROWS.map(({ key }) => (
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
        <h3 className="text-sm font-semibold">{t('progress.fateTitle')}</h3>
        <FateBar state={state} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('progress.moreStats')}</h3>
        <StatTiles state={state} />
      </section>
    </div>
  );
}
