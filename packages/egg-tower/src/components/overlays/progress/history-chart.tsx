'use client';

import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@maw/ui-lib/chart';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import type { StatSnapshot } from '../../../game';
import { useTranslations } from '../../../i18n/use-translations';
import { formatElapsed, toChartData } from './format';
import { FUNNEL_ROWS, MILK_ROWS } from './funnel';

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
  const t = useTranslations();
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
