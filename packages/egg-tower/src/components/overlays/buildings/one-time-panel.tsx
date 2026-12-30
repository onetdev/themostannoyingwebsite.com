'use client';

import { Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import {
  BankedPadRefund,
  BuyStationButton,
} from '#/components/overlays/shared';
import type { RefundablePanelProps } from '#/components/overlays/upgrade-list';
import { buildingsConfig } from '#/config';
import { getTrashCapacity } from '#/game/derived-stats';
import { useTranslations } from '#/i18n/use-translations';
import { type BuildingChip, BuildingItemRow } from './building-item-row';
import {
  DOG_HOUSE_STATION_ID,
  DUCK_STATION_ID,
  FISH_STATION_ID,
  PIER_STATION_ID,
  WELL_STATION_ID,
} from './constants';
import { type BuildingItemKey, getBuildingItemStatus } from './item-status';
import { purchaseChip } from './station-chips';

interface OneTimeRowProps {
  state: RefundablePanelProps['state'];
  item: BuildingItemKey;
  testId: string;
  label: string;
  icon: Parameters<typeof BuildingItemRow>[0]['icon'];
  owned: boolean;
  cost: number;
  stationId: string;
  description: string;
  padLabel: string;
  bank: number;
  onRefundPad?: (stationId: string) => void;
  onBuyStation?: (stationId: string) => void;
}

function OneTimeRow({
  state,
  item,
  testId,
  label,
  icon,
  owned,
  cost,
  stationId,
  description,
  padLabel,
  bank,
  onRefundPad,
  onBuyStation,
}: OneTimeRowProps) {
  const t = useTranslations();
  const status = getBuildingItemStatus(state, item);
  const chips: BuildingChip[] = owned
    ? []
    : [
        {
          id: stationId,
          icon,
          label: t('buildings.owned'),
          status: 'purchasable',
          meta: formatCurrency(cost),
          onSelect: onBuyStation ? () => onBuyStation(stationId) : undefined,
          disabled: state.coins + 0.005 < Math.max(0, cost - bank),
          testId: `egg-tower-chip-${stationId}`,
        },
      ];

  return (
    <BuildingItemRow
      testId={testId}
      icon={icon}
      title={label}
      status={status}
      chips={chips}
      details={
        owned ? (
          <span className="text-muted-foreground text-xs">
            {t('buildings.owned')}
          </span>
        ) : (
          <>
            <p className="text-muted-foreground text-xs">{description}</p>
            <Progress
              value={Math.min(bank, cost)}
              max={cost}
              aria-label={padLabel}
            />
            <span className="text-muted-foreground text-xs">{padLabel}</span>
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

/** One-time structures (well, dog house, pier, pond life). */
export function OneTimePanel({
  state,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps) {
  const t = useTranslations();
  const buildings = state.buildings;

  return (
    <div className="flex flex-col gap-3">
      <OneTimeRow
        state={state}
        item="well"
        testId="egg-tower-well"
        label={t('buildings.well')}
        icon="flask"
        owned={buildings.wellBuilt}
        cost={buildingsConfig.prices.well}
        stationId={WELL_STATION_ID}
        description={t('buildings.wellDescription')}
        padLabel={t('buildings.wellPad', {
          cost: formatCurrency(buildingsConfig.prices.well),
        })}
        bank={state.purchaseBanks[WELL_STATION_ID] ?? 0}
        onRefundPad={onRefundPad}
        onBuyStation={onBuyStation}
      />
      <OneTimeRow
        state={state}
        item="dog-house"
        testId="egg-tower-dog-house"
        label={t('buildings.dogHouse')}
        icon="heart"
        owned={buildings.dogHouseBuilt}
        cost={buildingsConfig.prices.dogHouse}
        stationId={DOG_HOUSE_STATION_ID}
        description={t('buildings.dogHouseDescription')}
        padLabel={t('buildings.dogHousePad', {
          cost: formatCurrency(buildingsConfig.prices.dogHouse),
        })}
        bank={state.purchaseBanks[DOG_HOUSE_STATION_ID] ?? 0}
        onRefundPad={onRefundPad}
        onBuyStation={onBuyStation}
      />
      <OneTimeRow
        state={state}
        item="pier"
        testId="egg-tower-pier"
        label={t('buildings.pier')}
        icon="mapMarker"
        owned={buildings.pierBuilt}
        cost={buildingsConfig.prices.pier}
        stationId={PIER_STATION_ID}
        description={t('buildings.pierDescription')}
        padLabel={t('buildings.pierPad', {
          cost: formatCurrency(buildingsConfig.prices.pier),
        })}
        bank={state.purchaseBanks[PIER_STATION_ID] ?? 0}
        onRefundPad={onRefundPad}
        onBuyStation={onBuyStation}
      />
      <OneTimeRow
        state={state}
        item="duck"
        testId="egg-tower-duck"
        label={t('buildings.duck')}
        icon="heart"
        owned={buildings.pondDuck}
        cost={buildingsConfig.prices.duck}
        stationId={DUCK_STATION_ID}
        description={t('buildings.duckDescription')}
        padLabel={t('buildings.duckPad', {
          cost: formatCurrency(buildingsConfig.prices.duck),
        })}
        bank={state.purchaseBanks[DUCK_STATION_ID] ?? 0}
        onRefundPad={onRefundPad}
        onBuyStation={onBuyStation}
      />
      <OneTimeRow
        state={state}
        item="fish"
        testId="egg-tower-fish"
        label={t('buildings.fish')}
        icon="heart"
        owned={buildings.pondFish}
        cost={buildingsConfig.prices.fish}
        stationId={FISH_STATION_ID}
        description={t('buildings.fishDescription')}
        padLabel={t('buildings.fishPad', {
          cost: formatCurrency(buildingsConfig.prices.fish),
        })}
        bank={state.purchaseBanks[FISH_STATION_ID] ?? 0}
        onRefundPad={onRefundPad}
        onBuyStation={onBuyStation}
      />
    </div>
  );
}

/** Trash can row: capacity stat in details, trash-upgrade chip inline. */
export function TrashCard({
  state,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps) {
  const t = useTranslations();
  const buildings = state.buildings;
  const trashLevel = buildings.trash.level;
  const trashCapacity = getTrashCapacity(trashLevel);
  const trashBank = state.purchaseBanks['upgrade-trash'] ?? 0;
  const status = getBuildingItemStatus(state, 'trash');
  const chips: BuildingChip[] = [
    purchaseChip({
      state,
      stationId: 'upgrade-trash',
      id: 'upgrade-trash',
      icon: 'trash',
      label: t('upgrades.trash.label'),
      onBuyStation,
      completeMeta: t('upgrades.maxed'),
    }),
  ];
  return (
    <BuildingItemRow
      testId="egg-tower-trash-panel"
      icon="trash"
      title={t('buildings.trash')}
      level={t('buildings.trashLevel', { level: trashLevel })}
      status={status}
      chips={chips}
      summary={t('buildings.trashUnits', {
        units: Math.floor(buildings.trash.units),
        capacity: trashCapacity,
      })}
      details={
        <>
          <Progress
            value={Math.min(buildings.trash.units, trashCapacity)}
            max={trashCapacity}
            aria-label={t('buildings.trashUnits', {
              units: Math.floor(buildings.trash.units),
              capacity: trashCapacity,
            })}
          />
          <span className="text-muted-foreground text-xs">
            {t('buildings.trashDescription')}
          </span>
          <BankedPadRefund
            stationId="upgrade-trash"
            bank={trashBank}
            onRefundPad={onRefundPad}
          />
        </>
      }
    />
  );
}
