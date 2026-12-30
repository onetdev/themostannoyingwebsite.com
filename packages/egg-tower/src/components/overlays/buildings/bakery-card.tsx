'use client';

import { formatCurrency } from '@maw/utils/formatter';
import {
  BankedPadRefund,
  BuyStationButton,
} from '#/components/overlays/shared';
import type { RefundablePanelProps } from '#/components/overlays/upgrade-list';
import { buildingsConfig } from '#/config';
import { getBreadCapacity } from '#/game/derived-stats';
import { useTranslations } from '#/i18n/use-translations';
import { type BuildingChip, BuildingItemRow } from './building-item-row';
import { BAKERY_STATION_ID } from './constants';
import { getBuildingItemStatus } from './item-status';
import { purchaseChip } from './station-chips';

/**
 * Bakery row: builds the bakery once the barn exists, then exposes the two
 * bread-storage tiers as chips.
 */
export function BakeryCard({
  state,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps) {
  const t = useTranslations();
  const isBuilt = state.buildings.bakery;
  const cost = buildingsConfig.prices.bakery;
  const bank = state.buildings.bakeryBank;
  const capacity = getBreadCapacity(state.buildings);
  const status = getBuildingItemStatus(state, 'bakery');

  const chips: BuildingChip[] = isBuilt
    ? [
        purchaseChip({
          state,
          stationId: 'bread-storage-1',
          id: 'bread-storage-1',
          icon: 'warehouse',
          label: t('buildings.storage.bread-storage'),
          metaLabel: '#1',
          onBuyStation,
        }),
        purchaseChip({
          state,
          stationId: 'bread-storage-2',
          id: 'bread-storage-2',
          icon: 'warehouse',
          label: t('buildings.storage.bread-storage'),
          metaLabel: '#2',
          onBuyStation,
        }),
      ]
    : [];

  return (
    <BuildingItemRow
      testId="egg-tower-bakery"
      icon="kitchen"
      title={t('buildings.bakery')}
      level={
        isBuilt ? t('buildings.bakeryBuilt') : t('buildings.bakeryNotBuilt')
      }
      status={status}
      chips={chips}
      summary={
        isBuilt ? t('buildings.breadStorageCount', { count: capacity }) : null
      }
      details={
        isBuilt ? (
          <span className="text-muted-foreground text-xs">
            {t('buildings.breadStorageCount', { count: capacity })}
          </span>
        ) : (
          <>
            <span className="text-muted-foreground text-xs">
              {t('buildings.bakeryPad', { cost: formatCurrency(cost) })}
            </span>
            <BuyStationButton
              state={state}
              stationId={BAKERY_STATION_ID}
              onBuyStation={onBuyStation}
            />
            <BankedPadRefund
              stationId={BAKERY_STATION_ID}
              bank={bank}
              onRefundPad={onRefundPad}
            />
          </>
        )
      }
    />
  );
}
