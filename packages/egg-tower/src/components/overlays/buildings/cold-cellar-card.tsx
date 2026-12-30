'use client';

import { Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import {
  BankedPadRefund,
  BuyStationButton,
} from '#/components/overlays/shared';
import type { RefundablePanelProps } from '#/components/overlays/upgrade-list';
import { buildingsConfig } from '#/config';
import { getMilkStorageCapacity, getUpgradeCost } from '#/game/derived-stats';
import { getUpgradeMaxLevel, isUpgradeUnlocked } from '#/game/progression';
import { useTranslations } from '#/i18n/use-translations';
import {
  type BuildingChip,
  BuildingItemRow,
  DetailBadge,
} from './building-item-row';
import { COLD_CELLAR_STATION_ID } from './constants';
import { getBuildingItemStatus } from './item-status';
import { upgradeChip } from './station-chips';
import { whole } from './whole';

const CELLAR_UPGRADE_STATION_ID = 'upgrade-coldCellar';

/**
 * Cold cellar row: standalone building where milk is churned into cheese and
 * butter. Hosts the cellar-capacity upgrade chip and shows churn stock in
 * details (spoiled goods included).
 */
export function ColdCellarCard({
  state,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps) {
  const t = useTranslations();
  const isBuilt = state.buildings.coldCellar;
  const cost = buildingsConfig.prices.coldCellar;
  const areaBank = state.purchaseBanks[COLD_CELLAR_STATION_ID] ?? 0;
  const status = getBuildingItemStatus(state, 'cold-cellar');
  const kitchen = state.kitchen;
  const level = state.upgrades.coldCellar;
  const maxLevel = getUpgradeMaxLevel('coldCellar');
  const upgradeCost = getUpgradeCost('coldCellar', level);
  const upgradeBank = state.purchaseBanks[CELLAR_UPGRADE_STATION_ID] ?? 0;
  const unlocked = isUpgradeUnlocked('coldCellar', state);
  const milkCapacity = getMilkStorageCapacity(state.buildings);

  const chips: BuildingChip[] = isBuilt
    ? [
        upgradeChip({
          state,
          id: 'cellar-capacity',
          icon: 'warehouse',
          label: t('upgrades.coldCellar.label'),
          stationId: CELLAR_UPGRADE_STATION_ID,
          level,
          maxLevel,
          locked: !unlocked,
          onBuyStation,
        }),
      ]
    : [];

  return (
    <BuildingItemRow
      testId="egg-tower-cold-cellar"
      icon="warehouse"
      title={t('buildings.coldCellar')}
      level={
        isBuilt ? t('upgrades.level', { level, max: maxLevel }) : undefined
      }
      status={status}
      chips={chips}
      summary={
        isBuilt
          ? t('buildings.coldCellarStock', {
              cheese: whole(kitchen.cheese),
              butter: whole(kitchen.butter),
            })
          : t('buildings.coldCellarChurn')
      }
      details={
        isBuilt ? (
          <>
            <span className="text-muted-foreground text-xs">
              {t('buildings.coldCellarDescription')}
            </span>
            <span className="text-muted-foreground text-xs">
              {t('buildings.coldCellarMilk', {
                milk: whole(kitchen.milk),
                capacity: milkCapacity,
              })}
            </span>
            <span className="text-muted-foreground text-xs">
              {t('buildings.coldCellarSpoiled', {
                cheese: whole(kitchen.cheeseRotten),
                butter: whole(kitchen.butterRotten),
                milk: whole(kitchen.milkRotten),
              })}
            </span>
            {kitchen.cheeseRotten + kitchen.butterRotten + kitchen.milkRotten >
            0 ? (
              <DetailBadge>
                {t('buildings.coldCellarSpoiledBadge', {
                  count: whole(
                    kitchen.cheeseRotten +
                      kitchen.butterRotten +
                      kitchen.milkRotten,
                  ),
                })}
              </DetailBadge>
            ) : null}
            <Progress
              value={Math.min(upgradeBank, upgradeCost)}
              max={upgradeCost}
              aria-label={t('upgrades.saveProgress', {
                cost: formatCurrency(upgradeCost),
              })}
            />
            <span className="text-muted-foreground text-xs">
              {t('upgrades.saveProgress', {
                cost: formatCurrency(upgradeCost),
              })}
            </span>
            <BuyStationButton
              state={state}
              stationId={CELLAR_UPGRADE_STATION_ID}
              onBuyStation={onBuyStation}
            />
            <BankedPadRefund
              stationId={CELLAR_UPGRADE_STATION_ID}
              bank={upgradeBank}
              onRefundPad={onRefundPad}
            />
          </>
        ) : (
          <>
            <span className="text-muted-foreground text-xs">
              {t('buildings.coldCellarChurn')}
            </span>
            <span className="text-muted-foreground text-xs">
              {t('buildings.coldCellarPad', { cost: formatCurrency(cost) })}
            </span>
            <BuyStationButton
              state={state}
              stationId={COLD_CELLAR_STATION_ID}
              onBuyStation={onBuyStation}
            />
            <BankedPadRefund
              stationId={COLD_CELLAR_STATION_ID}
              bank={areaBank}
              onRefundPad={onRefundPad}
            />
          </>
        )
      }
    />
  );
}
