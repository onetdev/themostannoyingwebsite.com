'use client';

import { Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import {
  BankedPadRefund,
  BuyStationButton,
} from '#/components/overlays/shared';
import type { RefundablePanelProps } from '#/components/overlays/upgrade-list';
import { buildingsConfig } from '#/config';
import { getDairyCost, getMilkStorageCapacity } from '#/game/derived-stats';
import { useTranslations } from '#/i18n/use-translations';
import { type BuildingChip, BuildingItemRow } from './building-item-row';
import { CATTLE_AREA_STATION_ID, COW_STATION_ID } from './constants';
import { getBuildingItemStatus } from './item-status';
import { purchaseChip } from './station-chips';
import { whole } from './whole';

/**
 * Cattle area row: builds the pasture, then exposes the cow pad and the two
 * milk-storage tiers as chips. Milk/cheese/butter stock lives in details.
 */
export function CowsPanel({
  state,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps) {
  const t = useTranslations();
  const dairy = state.buildings.dairy;
  const isBuilt = dairy.built;
  const isFull = dairy.cows >= buildingsConfig.dairy.maxCows;
  const dairyCost = getDairyCost(isBuilt ? dairy.level : 0);
  const bank = state.purchaseBanks[COW_STATION_ID] ?? 0;
  const cowCost = buildingsConfig.prices.cow;
  const dairyBank = state.buildings.dairy.bank;
  const status = getBuildingItemStatus(state, 'cattle-area');
  const milkCapacity = getMilkStorageCapacity(state.buildings);

  const chips: BuildingChip[] = isBuilt
    ? [
        purchaseChip({
          state,
          stationId: COW_STATION_ID,
          id: 'cow',
          icon: 'heart',
          label: t('station.cow'),
          onBuyStation,
          completeMeta: t('buildings.cowsMaxed'),
        }),
        purchaseChip({
          state,
          stationId: 'milk-storage-1',
          id: 'milk-storage-1',
          icon: 'warehouse',
          label: t('buildings.storage.milk-storage'),
          metaLabel: '#1',
          onBuyStation,
        }),
        purchaseChip({
          state,
          stationId: 'milk-storage-2',
          id: 'milk-storage-2',
          icon: 'warehouse',
          label: t('buildings.storage.milk-storage'),
          metaLabel: '#2',
          onBuyStation,
        }),
      ]
    : [];

  return (
    <BuildingItemRow
      testId="egg-tower-cows-panel"
      icon="heart"
      title={t('buildings.cattleArea')}
      level={
        isBuilt
          ? t('buildings.cattleBuilt', { level: dairy.level })
          : t('buildings.cattleNotBuilt')
      }
      status={status}
      chips={chips}
      summary={
        isBuilt
          ? t('buildings.cows', {
              count: whole(dairy.cows),
              max: buildingsConfig.dairy.maxCows,
            })
          : t('buildings.cowsRequireCattle')
      }
      details={
        isBuilt ? (
          <>
            <span className="text-muted-foreground text-xs">
              {t('buildings.cattleMilk', {
                milk: whole(state.kitchen.milk),
                capacity: milkCapacity,
              })}
            </span>
            {isFull ? (
              <span className="text-muted-foreground text-xs">
                {t('buildings.cowsMaxed')}
              </span>
            ) : (
              <>
                <Progress
                  value={Math.min(bank, cowCost)}
                  max={cowCost}
                  aria-label={t('buildings.cowPad', {
                    cost: formatCurrency(cowCost),
                  })}
                />
                <span className="text-muted-foreground text-xs">
                  {t('buildings.cowPad', { cost: formatCurrency(cowCost) })}
                </span>
                <BuyStationButton
                  state={state}
                  stationId={COW_STATION_ID}
                  onBuyStation={onBuyStation}
                />
                <BankedPadRefund
                  stationId={COW_STATION_ID}
                  bank={bank}
                  onRefundPad={onRefundPad}
                />
              </>
            )}
            <BankedPadRefund
              stationId={CATTLE_AREA_STATION_ID}
              bank={dairyBank}
              onRefundPad={onRefundPad}
            />
          </>
        ) : (
          <>
            <span className="text-muted-foreground text-xs">
              {t('buildings.cowsRequireCattle')}
            </span>
            <span className="text-muted-foreground text-xs">
              {t('buildings.cattlePad', {
                cost: formatCurrency(dairyCost),
              })}
            </span>
            <BuyStationButton
              state={state}
              stationId={CATTLE_AREA_STATION_ID}
              onBuyStation={onBuyStation}
            />
            <BankedPadRefund
              stationId={CATTLE_AREA_STATION_ID}
              bank={dairyBank}
              onRefundPad={onRefundPad}
            />
          </>
        )
      }
    />
  );
}
