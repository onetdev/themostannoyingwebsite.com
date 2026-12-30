'use client';

import { Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import {
  BankedPadRefund,
  BuyStationButton,
  type RefundablePanelProps,
} from '#/components/overlays/shared';
import { buildingsConfig } from '#/config';
import {
  DOG_HOUSE_STATION_ID,
  DOG_STATION_ID,
  DUCK_STATION_ID,
  FISH_STATION_ID,
  PIER_STATION_ID,
  WELL_STATION_ID,
} from '#/game';
import { getTrashCapacity } from '#/game/derived-stats';
import { useTranslations } from '#/i18n/use-translations';
import { type BuildingChip, BuildingItemRow } from './building-item-row';
import { type BuildingItemKey, getBuildingItemStatus } from './item-status';
import { purchaseChip } from './station-chips';

type OneTimeItemKey = 'well' | 'dog-house' | 'dog' | 'pier' | 'duck' | 'fish';

interface OneTimeItemDef {
  stationId: string;
  icon: Parameters<typeof BuildingItemRow>[0]['icon'];
  labelKey: string;
  descriptionKey: string;
  padKey: string;
  cost: number;
  owned: (buildings: RefundablePanelProps['state']['buildings']) => boolean;
}

const ONE_TIME_ITEMS: Record<OneTimeItemKey, OneTimeItemDef> = {
  well: {
    stationId: WELL_STATION_ID,
    icon: 'flask',
    labelKey: 'buildings.well',
    descriptionKey: 'buildings.wellDescription',
    padKey: 'buildings.wellPad',
    cost: buildingsConfig.prices.well,
    owned: (buildings) => buildings.wellBuilt,
  },
  'dog-house': {
    stationId: DOG_HOUSE_STATION_ID,
    icon: 'heart',
    labelKey: 'buildings.dogHouse',
    descriptionKey: 'buildings.dogHouseDescription',
    padKey: 'buildings.dogHousePad',
    cost: buildingsConfig.prices.dogHouse,
    owned: (buildings) => buildings.dogHouseBuilt,
  },
  dog: {
    stationId: DOG_STATION_ID,
    icon: 'heart',
    labelKey: 'buildings.dog',
    descriptionKey: 'buildings.dogDescription',
    padKey: 'buildings.dogPad',
    cost: buildingsConfig.prices.dog,
    owned: (buildings) => buildings.dogBought,
  },
  pier: {
    stationId: PIER_STATION_ID,
    icon: 'mapMarker',
    labelKey: 'buildings.pier',
    descriptionKey: 'buildings.pierDescription',
    padKey: 'buildings.pierPad',
    cost: buildingsConfig.prices.pier,
    owned: (buildings) => buildings.pierBuilt,
  },
  duck: {
    stationId: DUCK_STATION_ID,
    icon: 'heart',
    labelKey: 'buildings.duck',
    descriptionKey: 'buildings.duckDescription',
    padKey: 'buildings.duckPad',
    cost: buildingsConfig.prices.duck,
    owned: (buildings) => buildings.pondDuck,
  },
  fish: {
    stationId: FISH_STATION_ID,
    icon: 'heart',
    labelKey: 'buildings.fish',
    descriptionKey: 'buildings.fishDescription',
    padKey: 'buildings.fishPad',
    cost: buildingsConfig.prices.fish,
    owned: (buildings) => buildings.pondFish,
  },
};

const ONE_TIME_ITEM_KEYS: readonly OneTimeItemKey[] = [
  'well',
  'dog-house',
  'dog',
  'pier',
  'duck',
  'fish',
];

export function OneTimeRow({
  state,
  item,
  onRefundPad,
  onBuyStation,
}: {
  state: RefundablePanelProps['state'];
  item: OneTimeItemKey;
  onRefundPad?: (stationId: string) => void;
  onBuyStation?: (stationId: string) => void;
}) {
  const t = useTranslations();
  const def = ONE_TIME_ITEMS[item];
  const owned = def.owned(state.buildings);
  const bank = state.purchaseBanks[def.stationId] ?? 0;
  const status = getBuildingItemStatus(state, item);
  const label = t(def.labelKey as never);
  const padLabel = t(def.padKey as never, {
    cost: formatCurrency(def.cost),
  });
  const chips: BuildingChip[] = owned
    ? []
    : [
        purchaseChip({
          state,
          stationId: def.stationId,
          id: def.stationId,
          icon: def.icon,
          label,
          onBuyStation,
        }),
      ];

  return (
    <BuildingItemRow
      testId={`egg-tower-${item}`}
      icon={def.icon}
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
            <p className="text-muted-foreground text-xs">
              {t(def.descriptionKey as never)}
            </p>
            <Progress
              value={Math.min(bank, def.cost)}
              max={def.cost}
              aria-label={padLabel}
            />
            <span className="text-muted-foreground text-xs">{padLabel}</span>
            <BuyStationButton
              state={state}
              stationId={def.stationId}
              onBuyStation={onBuyStation}
            />
            <BankedPadRefund
              stationId={def.stationId}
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
  return (
    <div className="flex flex-col gap-3">
      {ONE_TIME_ITEM_KEYS.map((item) => (
        <OneTimeRow
          key={item}
          state={state}
          item={item}
          onRefundPad={onRefundPad}
          onBuyStation={onBuyStation}
        />
      ))}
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
