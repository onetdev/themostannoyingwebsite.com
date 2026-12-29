'use client';

import { Badge, Icon, type IconAliaseKey, Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { BankedPadRefund, SectionCard } from '#/components/overlays/shared';
import type { RefundablePanelProps } from '#/components/overlays/upgrade-list';
import { buildingsConfig } from '#/config';
import { getTrashCapacity } from '#/game/derived-stats';
import { useTranslations } from '#/i18n/use-translations';
import {
  COLD_CELLAR_STATION_ID,
  DOG_HOUSE_STATION_ID,
  DUCK_STATION_ID,
  FISH_STATION_ID,
  PIER_STATION_ID,
  WELL_STATION_ID,
} from './constants';

export function OneTimePanel({ state, onRefundPad }: RefundablePanelProps) {
  const t = useTranslations();
  const buildings = state.buildings;
  const trashLevel = buildings.trash.level;
  const trashCapacity = getTrashCapacity(trashLevel);

  return (
    <div className="flex flex-col gap-3">
      {buildings.barnBuilt || buildings.coldCellar ? (
        <OneTimeRow
          testId="egg-tower-cold-cellar"
          label={t('buildings.coldCellar')}
          icon="warehouse"
          owned={buildings.coldCellar}
          cost={buildingsConfig.prices.coldCellar}
          stationId={COLD_CELLAR_STATION_ID}
          description={t('buildings.coldCellarDescription')}
          padLabel={t('buildings.coldCellarPad', {
            cost: formatCurrency(buildingsConfig.prices.coldCellar),
          })}
          bank={state.purchaseBanks[COLD_CELLAR_STATION_ID] ?? 0}
          onRefundPad={onRefundPad}
        />
      ) : null}
      <OneTimeRow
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
      />
      <OneTimeRow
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
      />
      <OneTimeRow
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
      />
      <OneTimeRow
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
      />
      <OneTimeRow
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
      />
      <SectionCard testId="egg-tower-trash-panel">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-medium">
            <Icon
              icon="trash"
              aria-hidden
              className="text-muted-foreground size-3.5 shrink-0"
            />
            {t('buildings.trash')}
          </span>
          <Badge variant="outline">
            {t('buildings.trashLevel', { level: trashLevel })}
          </Badge>
        </div>
        <span className="text-muted-foreground text-xs">
          {t('buildings.trashUnits', {
            units: Math.floor(buildings.trash.units),
            capacity: trashCapacity,
          })}
        </span>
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
      </SectionCard>
    </div>
  );
}

function OneTimeRow({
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
}: {
  testId: string;
  label: string;
  icon: IconAliaseKey;
  owned: boolean;
  cost: number;
  stationId: string;
  description: string;
  padLabel: string;
  bank: number;
  onRefundPad?: (stationId: string) => void;
}) {
  const t = useTranslations();

  return (
    <SectionCard testId={testId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Icon
            icon={icon}
            aria-hidden
            className="text-muted-foreground size-3.5 shrink-0"
          />
          {label}
        </span>
        <Badge variant={owned ? 'default' : 'outline'}>
          {owned ? t('buildings.owned') : formatCurrency(cost)}
        </Badge>
      </div>
      <p className="text-muted-foreground text-xs">{description}</p>
      {owned ? null : (
        <>
          <Progress
            value={Math.min(bank, cost)}
            max={cost}
            aria-label={padLabel}
          />
          <span className="text-muted-foreground text-xs">{padLabel}</span>
          <BankedPadRefund
            stationId={stationId}
            bank={bank}
            onRefundPad={onRefundPad}
          />
        </>
      )}
    </SectionCard>
  );
}
