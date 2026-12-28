'use client';

import type { PanelProps } from '#/components/overlays/shared';
import { useTranslations } from '#/i18n/use-translations';

export const FUNNEL_ROWS = [
  { key: 'eggsLaid', tone: 'bg-primary' },
  { key: 'eggsCollected', tone: 'bg-info' },
  { key: 'eggsCooked', tone: 'bg-tertiary' },
  { key: 'eggsSold', tone: 'bg-success' },
] as const;

export const MILK_ROWS = [
  { key: 'milkProduced', tone: 'bg-primary', textTone: 'text-primary' },
  { key: 'milkCollected', tone: 'bg-info', textTone: 'text-info' },
  { key: 'milkChurned', tone: 'bg-tertiary', textTone: 'text-tertiary' },
  { key: 'milkSold', tone: 'bg-success', textTone: 'text-success' },
] as const;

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
  const t = useTranslations();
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
  const t = useTranslations();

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
  const t = useTranslations();

  return (
    <StatFunnel
      rows={MILK_ROWS}
      valueAt={(key) => state.stats[key]}
      testId="egg-tower-progress-milk-funnel"
      label={t('progress.milkFunnelLabel')}
    />
  );
}
