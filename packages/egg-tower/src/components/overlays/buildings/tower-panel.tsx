'use client';

import { Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import {
  BankedPadRefund,
  BuyStationButton,
} from '#/components/overlays/shared';
import type { RefundablePanelProps } from '#/components/overlays/upgrade-list';
import { economyConfig } from '#/config';
import { areAllLoansPaidOff, getPurchaseStations } from '#/game';
import { getDataCenterCost } from '#/game/derived-stats';
import { useTranslations } from '#/i18n/use-translations';
import { type BuildingChip, BuildingItemRow } from './building-item-row';
import { getBuildingItemStatus } from './item-status';

/**
 * Data center row: icon + title + level in the header, lock/check state, a
 * chip for the next strip and all save/buy/refund details collapsed by
 * default.
 */
export function TowerPanel({
  state,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps) {
  const t = useTranslations();
  const level = state.dataCenterLevel;
  const maxLevel = economyConfig.dataCenter.maxLevel;
  const isMaxed = level >= maxLevel;
  const isLocked = !areAllLoansPaidOff(state);
  const nextCost = getDataCenterCost(level + 1);
  const stationId = level >= 1 ? 'datacenter-block' : 'data-center';
  const bank = state.purchaseBanks[stationId] ?? 0;
  const status = getBuildingItemStatus(state, 'datacenter');

  const offered = getPurchaseStations(state).find(
    (station) => station.id === stationId,
  );
  const chips: BuildingChip[] = isLocked
    ? [
        {
          id: 'datacenter-locked',
          icon: 'lock',
          label: t('buildings.lockedRequiresLoans'),
          status: 'locked',
          testId: 'egg-tower-chip-datacenter-locked',
        },
      ]
    : isMaxed
      ? [
          {
            id: 'datacenter-maxed',
            icon: 'check',
            label: t('datacenter.maxed'),
            status: 'complete',
            testId: 'egg-tower-chip-datacenter-maxed',
          },
        ]
      : [
          {
            id: 'datacenter-next',
            icon: 'warehouse',
            label: t('station.datacenterBlock'),
            meta: formatCurrency(nextCost),
            status: offered?.locked ? 'locked' : 'purchasable',
            onSelect:
              offered && !offered.locked && onBuyStation
                ? () => onBuyStation(stationId)
                : undefined,
            disabled:
              !offered || state.coins + 0.005 < Math.max(0, nextCost - bank),
            testId: 'egg-tower-chip-datacenter-next',
          },
        ];

  return (
    <BuildingItemRow
      testId="egg-tower-datacenter"
      icon="warehouse"
      title={t('buildings.datacenter')}
      level={t('upgrades.level', { level, max: maxLevel })}
      status={status}
      chips={chips}
      details={
        isMaxed ? (
          <span className="text-muted-foreground text-xs">
            {t('datacenter.maxed')}
          </span>
        ) : isLocked ? (
          <span className="text-muted-foreground text-xs">
            {t('datacenter.locked')}
          </span>
        ) : (
          <>
            <Progress
              value={Math.min(bank, nextCost)}
              max={nextCost}
              aria-label={t('datacenter.saveProgress', {
                cost: formatCurrency(nextCost),
              })}
            />
            <span className="text-muted-foreground text-xs">
              {t('datacenter.saveProgress', {
                cost: formatCurrency(nextCost),
              })}
            </span>
            <BuyStationButton
              state={state}
              stationId={stationId}
              onBuyStation={onBuyStation}
            />
            <BankedPadRefund
              stationId={stationId}
              bank={bank}
              onRefundPad={onRefundPad}
            />
          </>
        )
      }
    />
  );
}
