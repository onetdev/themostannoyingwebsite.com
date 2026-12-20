'use client';

import { Badge, Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { useTranslations } from 'next-intl';
import { DATA_CENTER_MAX_LEVEL, getDataCenterCost } from '../../game';
import type { PanelProps } from './shared';
import { PlotList, UpgradeList } from './upgrade-list';

export function TowerPanel({ state }: PanelProps) {
  const t = useTranslations('eggTower');
  const isMaxed = state.dataCenterLevel >= DATA_CENTER_MAX_LEVEL;
  const isLocked =
    state.loans.some((loan) => loan.remaining > 0.005) ||
    state.loans.length === 0;
  const nextCost = getDataCenterCost(state.dataCenterLevel + 1);
  const bank = state.purchaseBanks['data-center'] ?? 0;

  return (
    <div
      className="border-border flex flex-col gap-2 rounded-lg border p-3 text-xs"
      data-testid="egg-tower-skyscraper"
    >
      {isMaxed ? (
        <Badge variant="secondary" className="w-fit text-xs">
          {t('skyscraper.maxed')}
        </Badge>
      ) : isLocked ? (
        <span className="text-muted-foreground">{t('skyscraper.locked')}</span>
      ) : (
        <>
          <Progress
            value={Math.min(bank, nextCost)}
            max={nextCost}
            aria-label={t('skyscraper.saveProgress', {
              cost: formatCurrency(nextCost),
            })}
          />
          <span className="text-muted-foreground">
            {t('skyscraper.saveProgress', {
              cost: formatCurrency(nextCost),
            })}
          </span>
        </>
      )}
    </div>
  );
}

export function BuildingsPanel({ state }: PanelProps) {
  const t = useTranslations('eggTower');

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.coops')}</h3>
        <PlotList state={state} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.upgrades')}</h3>
        <UpgradeList state={state} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.tower')}</h3>
        <TowerPanel state={state} />
      </section>
    </div>
  );
}
