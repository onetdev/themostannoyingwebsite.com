'use client';

import { useTranslations } from 'next-intl';
import type { PanelProps } from './shared';

interface FunnelRow {
  key: 'eggsLaid' | 'eggsCollected' | 'eggsCooked' | 'eggsSold';
  value: number;
  tone: string;
}

export function FunnelBars({ state }: PanelProps) {
  const t = useTranslations('eggTower');
  const rows: FunnelRow[] = [
    { key: 'eggsLaid', value: state.stats.eggsLaid, tone: 'bg-primary' },
    { key: 'eggsCollected', value: state.stats.eggsCollected, tone: 'bg-info' },
    { key: 'eggsCooked', value: state.stats.eggsCooked, tone: 'bg-tertiary' },
    { key: 'eggsSold', value: state.stats.eggsSold, tone: 'bg-success' },
  ];
  const peak = Math.max(1, state.stats.eggsLaid);

  return (
    <div
      className="flex flex-col gap-2"
      data-testid="egg-tower-progress-funnel"
      role="img"
      aria-label={t('progress.funnelLabel')}
    >
      {rows.map((row) => {
        const percent = Math.min(100, (row.value / peak) * 100);
        return (
          <div key={row.key} className="flex items-center gap-2">
            <span className="text-muted-foreground w-16 shrink-0 truncate text-[11px] sm:w-24 sm:text-xs">
              {t(`progress.${row.key}` as const)}
            </span>
            <span className="bg-muted relative h-4 flex-1 overflow-hidden rounded-md">
              <span
                className={`${row.tone} absolute inset-y-0 left-0 rounded-md transition-[width]`}
                style={{ width: `${percent}%` }}
              />
            </span>
            <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums">
              {row.value}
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

export function ProgressPanel({ state }: PanelProps) {
  const t = useTranslations('eggTower');

  return (
    <div className="flex flex-col gap-4 text-xs">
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
