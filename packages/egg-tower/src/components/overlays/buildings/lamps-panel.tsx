'use client';

import { Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import {
  BankedPadRefund,
  BuyStationButton,
} from '#/components/overlays/shared';
import type { RefundablePanelProps } from '#/components/overlays/upgrade-list';
import { buildingsConfig } from '#/config';
import { lampNameKey } from '#/game/layout/tile-map';
import { LAMP_POSTS } from '#/game/progression';
import { useTranslations } from '#/i18n/use-translations';
import { BuildingItemRow } from './building-item-row';
import { LAMP_STATION_IDS } from './constants';
import {
  type BuildingItemKey,
  getBuildingItemStatus,
  type ItemStatus,
  sortByItemStatus,
} from './item-status';

interface LampRowData {
  index: number;
  stationId: string;
  owned: boolean;
  bank: number;
  status: ItemStatus;
}

function lampLabel(
  index: number,
  t: ReturnType<typeof useTranslations>,
): string {
  const key = lampNameKey(index);
  if (!key) {
    return t('buildings.lampNumber', { number: index + 1 });
  }
  return t(`station.lamps.${key}` as never);
}

function LampRow({
  state,
  lamp,
  onRefundPad,
  onBuyStation,
}: {
  state: RefundablePanelProps['state'];
  lamp: LampRowData;
  onRefundPad?: (stationId: string) => void;
  onBuyStation?: (stationId: string) => void;
}) {
  const t = useTranslations();
  const cost = buildingsConfig.prices.lamp;

  return (
    <BuildingItemRow
      testId={`egg-tower-lamp-${lamp.index}`}
      icon="sun"
      title={lampLabel(lamp.index, t)}
      status={lamp.status}
      summary={
        lamp.owned
          ? t('buildings.lampOwned')
          : t('buildings.lampPad', { cost: formatCurrency(cost) })
      }
      details={
        lamp.owned ? (
          <span className="text-muted-foreground text-xs">
            {t('buildings.lampOwned')}
          </span>
        ) : (
          <>
            <Progress
              value={Math.min(lamp.bank, cost)}
              max={cost}
              aria-label={t('buildings.lampPad', {
                cost: formatCurrency(cost),
              })}
            />
            <BuyStationButton
              state={state}
              stationId={lamp.stationId}
              onBuyStation={onBuyStation}
            />
            <BankedPadRefund
              stationId={lamp.stationId}
              bank={lamp.bank}
              onRefundPad={onRefundPad}
            />
          </>
        )
      }
    />
  );
}

/**
 * Lamp posts tab: each post is named after the landmark it lights, and the
 * list sorts purchasable lamps first, completed ones last.
 */
export function LampsPanel({
  state,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps) {
  const t = useTranslations();
  const lampCount = Math.max(LAMP_POSTS.length, state.lamps.length);
  const ownedCount = state.lamps.filter(Boolean).length;
  const lamps: LampRowData[] = Array.from(
    { length: lampCount },
    (_, index) => ({
      index,
      stationId: LAMP_STATION_IDS[index] ?? `lamp-${index}`,
      owned: state.lamps[index] === true,
      bank: state.purchaseBanks[`lamp-${index}`] ?? 0,
      status: getBuildingItemStatus(state, `lamp-${index}` as BuildingItemKey),
    }),
  );
  const sorted = sortByItemStatus(lamps);

  return (
    <div className="flex flex-col gap-2">
      <span
        className="text-muted-foreground px-3 pt-3 text-xs"
        data-testid="egg-tower-lamps-count"
      >
        {t('buildings.lampsCount', {
          owned: ownedCount,
          total: lampCount,
        })}
      </span>
      <div className="flex flex-col gap-3 px-3">
        {sorted.map((lamp) => (
          <LampRow
            key={lamp.index}
            state={state}
            lamp={lamp}
            onRefundPad={onRefundPad}
            onBuyStation={onBuyStation}
          />
        ))}
      </div>
    </div>
  );
}
