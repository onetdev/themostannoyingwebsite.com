'use client';

import { Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import {
  BankedPadRefund,
  BuyStationButton,
} from '#/components/overlays/shared';
import type { RefundablePanelProps } from '#/components/overlays/upgrade-list';
import { buildingsConfig } from '#/config';
import {
  getCoopEggCapacityForBuildings,
  getHenCapacity,
} from '#/game/derived-stats';
import { getUpgradeMaxLevel } from '#/game/progression';
import { useTranslations } from '#/i18n/use-translations';
import { type BuildingChip, BuildingItemRow } from './building-item-row';
import { ADD_HEN_STATION_ID, CHICKEN_AREA_STATION_ID } from './constants';
import { getBuildingItemStatus } from './item-status';
import { purchaseChip, upgradeChip } from './station-chips';
import { whole } from './whole';

/**
 * Chicken area row: builds the yard, then exposes add-hen, upgrade-coop and
 * the two egg-storage tiers as inline chips; egg/hen stats and spoiled eggs
 * live in the collapsible details.
 */
export function ChickenAreaCard({
  state,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps) {
  const t = useTranslations();
  const coop = state.coops[0];
  if (!coop) {
    return null;
  }
  const isBuilt = state.buildings.chickenArea;
  const coopLevel = state.upgrades.coop;
  const henCapacity = getHenCapacity(coopLevel);
  const eggCapacity = getCoopEggCapacityForBuildings(state.buildings);
  const isFull = coop.hens >= henCapacity;
  const henBank = state.purchaseBanks[ADD_HEN_STATION_ID] ?? 0;
  const areaBank = state.buildings.chickenBank;
  const henCost = buildingsConfig.prices.hen;
  const areaCost = buildingsConfig.prices.chickenArea;
  const status = getBuildingItemStatus(state, 'chicken-area');
  const coopMax = getUpgradeMaxLevel('coop');

  const chips: BuildingChip[] = isBuilt
    ? [
        purchaseChip({
          state,
          stationId: ADD_HEN_STATION_ID,
          id: 'add-hen',
          icon: 'egg',
          label: t('station.addHen'),
          onBuyStation,
          completeMeta: t('buildings.coopFull'),
        }),
        upgradeChip({
          state,
          id: 'upgrade-coop',
          icon: 'warehouse',
          label: t('upgrades.coop.label'),
          stationId: 'upgrade-coop',
          level: coopLevel,
          maxLevel: coopMax,
          onBuyStation,
        }),
        purchaseChip({
          state,
          stationId: 'egg-storage-1',
          id: 'egg-storage-1',
          icon: 'warehouse',
          label: t('buildings.storage.egg-storage'),
          metaLabel: `#1`,
          onBuyStation,
        }),
        purchaseChip({
          state,
          stationId: 'egg-storage-2',
          id: 'egg-storage-2',
          icon: 'warehouse',
          label: t('buildings.storage.egg-storage'),
          metaLabel: `#2`,
          onBuyStation,
        }),
      ]
    : [];

  return (
    <BuildingItemRow
      testId="egg-tower-plot-0"
      icon="warehouse"
      title={t('buildings.coops')}
      level={
        isBuilt
          ? t('plots.coopLevel', { level: coopLevel })
          : t('buildings.coopNotBuilt')
      }
      status={status}
      chips={chips}
      summary={
        isBuilt
          ? t('plots.hens', {
              count: whole(coop.hens),
              capacity: henCapacity,
            })
          : t('buildings.coopPad', { cost: formatCurrency(areaCost) })
      }
      details={
        isBuilt ? (
          <>
            <div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-xs">
              <span>
                {t('plots.eggs', {
                  count: whole(coop.eggs + coop.rotten),
                  capacity: eggCapacity,
                })}
              </span>
              {coop.rotten > 0 ? (
                <span className="text-error">
                  {t('plots.rotten', { count: whole(coop.rotten) })}
                </span>
              ) : null}
            </div>
            {!isFull ? (
              <>
                <Progress
                  value={Math.min(henBank, henCost)}
                  max={henCost}
                  aria-label={t('buildings.henPad', {
                    cost: formatCurrency(henCost),
                  })}
                />
                <span className="text-muted-foreground text-xs">
                  {t('buildings.henPad', { cost: formatCurrency(henCost) })}
                </span>
                <BuyStationButton
                  state={state}
                  stationId={ADD_HEN_STATION_ID}
                  onBuyStation={onBuyStation}
                />
                <BankedPadRefund
                  stationId={ADD_HEN_STATION_ID}
                  bank={henBank}
                  onRefundPad={onRefundPad}
                />
              </>
            ) : null}
            <BankedPadRefund
              stationId={CHICKEN_AREA_STATION_ID}
              bank={areaBank}
              onRefundPad={onRefundPad}
            />
          </>
        ) : (
          <>
            <span className="text-muted-foreground text-xs">
              {t('buildings.coopPad', { cost: formatCurrency(areaCost) })}
            </span>
            <BuyStationButton
              state={state}
              stationId={CHICKEN_AREA_STATION_ID}
              onBuyStation={onBuyStation}
            />
            <BankedPadRefund
              stationId={CHICKEN_AREA_STATION_ID}
              bank={areaBank}
              onRefundPad={onRefundPad}
            />
          </>
        )
      }
    />
  );
}
