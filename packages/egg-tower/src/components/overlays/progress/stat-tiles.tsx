'use client';

import type { PanelProps } from '#/components/overlays/shared';
import { useTranslations } from '#/i18n/use-translations';
import { MILK_ROWS } from './funnel';

export function StatTiles({ state }: PanelProps) {
  const t = useTranslations();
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
  const t = useTranslations();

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
