'use client';

import { Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import {
  BankedPadRefund,
  BuyStationButton,
} from '#/components/overlays/shared';
import type { RefundablePanelProps } from '#/components/overlays/upgrade-list';
import { getSiloCapacity, getUpgradeCost } from '#/game/derived-stats';
import { getUpgradeMaxLevel, isUpgradeUnlocked } from '#/game/progression';
import { useTranslations } from '#/i18n/use-translations';
import { type BuildingChip, BuildingItemRow } from './building-item-row';
import { getBuildingItemStatus } from './item-status';
import { upgradeChip } from './station-chips';
import { whole } from './whole';

const SILO_UPGRADE_STATION_ID = 'upgrade-silo';
const HARVESTER_STATION_ID = 'upgrade-harvester';

/**
 * Silo row: capacity tier and the silo-wheat harvester machine live here as
 * chips on the silo, together with the stored-wheat stat in details.
 */
export function SiloCard({
  state,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps) {
  const t = useTranslations();
  const silo = state.buildings.silo;
  const status = getBuildingItemStatus(state, 'silo');
  const capacity = getSiloCapacity(
    Math.max(1, state.upgrades.silo, silo.level),
  );
  const siloLevel = state.upgrades.silo;
  const siloMax = getUpgradeMaxLevel('silo');
  const siloCost = getUpgradeCost('silo', siloLevel);
  const siloBank = state.purchaseBanks[SILO_UPGRADE_STATION_ID] ?? 0;
  const harvesterUnlocked = isUpgradeUnlocked('harvester', state);
  const harvesterLevel = state.upgrades.harvester;
  const harvesterMax = getUpgradeMaxLevel('harvester');

  const chips: BuildingChip[] = [
    upgradeChip({
      state,
      id: 'silo-capacity',
      icon: 'warehouse',
      label: t('upgrades.silo.label'),
      stationId: SILO_UPGRADE_STATION_ID,
      level: siloLevel,
      maxLevel: siloMax,
      onBuyStation,
    }),
    upgradeChip({
      state,
      id: 'silo-harvester',
      icon: 'truck',
      label: t('upgrades.harvester.label'),
      stationId: HARVESTER_STATION_ID,
      level: harvesterLevel,
      maxLevel: harvesterMax,
      locked: !harvesterUnlocked,
      onBuyStation,
    }),
  ];

  return (
    <BuildingItemRow
      testId="egg-tower-silo"
      icon="warehouse"
      title={t('buildings.silo')}
      level={`${Math.min(capacity, whole(silo.wheat))} / ${capacity}`}
      status={status}
      chips={chips}
      details={
        <>
          <span className="text-muted-foreground text-xs">
            {t('upgrades.silo.description')}
          </span>
          {siloLevel < siloMax ? (
            <>
              <Progress
                value={Math.min(siloBank, siloCost)}
                max={siloCost}
                aria-label={t('upgrades.saveProgress', {
                  cost: formatCurrency(siloCost),
                })}
              />
              <span className="text-muted-foreground text-xs">
                {t('upgrades.saveProgress', {
                  cost: formatCurrency(siloCost),
                })}
              </span>
              <BuyStationButton
                state={state}
                stationId={SILO_UPGRADE_STATION_ID}
                onBuyStation={onBuyStation}
              />
              <BankedPadRefund
                stationId={SILO_UPGRADE_STATION_ID}
                bank={siloBank}
                onRefundPad={onRefundPad}
              />
            </>
          ) : null}
          <span className="text-muted-foreground text-xs">
            {t('upgrades.harvester.description')}
          </span>
          <span className="text-muted-foreground text-xs">
            {t('buildings.siloCapacityNote', { capacity })}
          </span>
        </>
      }
    />
  );
}
