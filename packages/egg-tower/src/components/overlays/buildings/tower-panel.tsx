'use client';

import { Badge, Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { BankedPadRefund } from '#/components/overlays/shared';
import type { RefundablePanelProps } from '#/components/overlays/upgrade-list';
import { economyConfig } from '#/config';
import { areAllLoansPaidOff } from '#/game';
import { getDataCenterCost } from '#/game/derived-stats';
import { useTranslations } from '#/i18n/use-translations';

export function TowerPanel({ state, onRefundPad }: RefundablePanelProps) {
  const t = useTranslations();
  const isMaxed = state.dataCenterLevel >= economyConfig.dataCenter.maxLevel;
  const isLocked = !areAllLoansPaidOff(state);
  const nextCost = getDataCenterCost(state.dataCenterLevel + 1);
  const stationId = 'data-center';
  const bank = state.purchaseBanks[stationId] ?? 0;

  return (
    <div
      className="border-border flex flex-col gap-2 rounded-lg border p-3 text-xs"
      data-testid="egg-tower-datacenter"
    >
      {isMaxed ? (
        <Badge variant="secondary" className="w-fit text-xs">
          {t('datacenter.maxed')}
        </Badge>
      ) : isLocked ? (
        <span className="text-muted-foreground">{t('datacenter.locked')}</span>
      ) : (
        <>
          <Progress
            value={Math.min(bank, nextCost)}
            max={nextCost}
            aria-label={t('datacenter.saveProgress', {
              cost: formatCurrency(nextCost),
            })}
          />
          <span className="text-muted-foreground">
            {t('datacenter.saveProgress', {
              cost: formatCurrency(nextCost),
            })}
          </span>
          <BankedPadRefund
            stationId={stationId}
            bank={bank}
            onRefundPad={onRefundPad}
          />
        </>
      )}
    </div>
  );
}
