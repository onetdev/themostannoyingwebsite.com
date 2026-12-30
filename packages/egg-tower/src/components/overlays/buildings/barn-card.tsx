'use client';

import { Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import {
  BankedPadRefund,
  BuyStationButton,
} from '#/components/overlays/shared';
import type { RefundablePanelProps } from '#/components/overlays/upgrade-list';
import { buildingsConfig } from '#/config';
import { getUpgradeCost } from '#/game/derived-stats';
import { getUpgradeMaxLevel } from '#/game/progression';
import { useTranslations } from '#/i18n/use-translations';
import { type BuildingChip, BuildingItemRow } from './building-item-row';
import { BARN_STATION_ID } from './constants';
import { getBuildingItemStatus } from './item-status';
import { upgradeChip } from './station-chips';

const BARN_UPGRADE_STATION_ID = 'upgrade-kitchen';

/**
 * Barn row: builds the barn plot, then hosts the barn/kitchen upgrade track
 * as an inline chip (its upgrades live on the building, not a separate tab).
 */
export function BarnCard({
  state,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps) {
  const t = useTranslations();
  const isBuilt = state.buildings.barnBuilt;
  const cost = buildingsConfig.prices.barnPlot;
  const areaBank = state.buildings.barnBank;
  const level = state.upgrades.kitchen;
  const maxLevel = getUpgradeMaxLevel('kitchen');
  const upgradeCost = getUpgradeCost('kitchen', level);
  const upgradeBank = state.purchaseBanks[BARN_UPGRADE_STATION_ID] ?? 0;
  const isMaxed = level >= maxLevel;
  const status = getBuildingItemStatus(state, 'barn');

  const chips: BuildingChip[] = isBuilt
    ? [
        upgradeChip({
          state,
          id: 'barn-upgrade',
          icon: 'kitchen',
          label: t('upgrades.kitchen.label'),
          stationId: BARN_UPGRADE_STATION_ID,
          level,
          maxLevel,
          onBuyStation,
        }),
      ]
    : [];

  const details = isBuilt ? (
    <>
      <span className="text-muted-foreground text-xs">
        {t('upgrades.kitchen.description')}
      </span>
      {isMaxed ? (
        <span className="text-muted-foreground text-xs">
          {t('upgrades.maxed')}
        </span>
      ) : (
        <>
          <Progress
            value={Math.min(upgradeBank, upgradeCost)}
            max={upgradeCost}
            aria-label={t('upgrades.saveProgress', {
              cost: formatCurrency(upgradeCost),
            })}
          />
          <span className="text-muted-foreground text-xs">
            {t('upgrades.saveProgress', { cost: formatCurrency(upgradeCost) })}
          </span>
          <BuyStationButton
            state={state}
            stationId={BARN_UPGRADE_STATION_ID}
            onBuyStation={onBuyStation}
          />
          <BankedPadRefund
            stationId={BARN_UPGRADE_STATION_ID}
            bank={upgradeBank}
            onRefundPad={onRefundPad}
          />
        </>
      )}
    </>
  ) : (
    <>
      <span className="text-muted-foreground text-xs">
        {t('buildings.barnPad', { cost: formatCurrency(cost) })}
      </span>
      <BuyStationButton
        state={state}
        stationId={BARN_STATION_ID}
        onBuyStation={onBuyStation}
      />
      <BankedPadRefund
        stationId={BARN_STATION_ID}
        bank={areaBank}
        onRefundPad={onRefundPad}
      />
    </>
  );

  return (
    <BuildingItemRow
      testId="egg-tower-barn"
      icon="warehouse"
      title={t('station.barn')}
      level={
        isBuilt ? t('upgrades.level', { level, max: maxLevel }) : undefined
      }
      status={status}
      chips={chips}
      summary={
        isBuilt
          ? t('buildings.barnLevel', { level })
          : t('buildings.barnNotBuilt')
      }
      details={details}
    />
  );
}
