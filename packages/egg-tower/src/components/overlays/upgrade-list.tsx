'use client';

import { Badge, Icon, type IconAliaseKey, Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import {
  getCoopEggCapacityForBuildings,
  getHenCapacity,
  getUpgradeCost,
} from '#/game/derived-stats';
import {
  getUpgradeMaxLevel,
  UPGRADE_ORDER,
  type UpgradeId,
} from '#/game/progression';
import { useTranslations } from '#/i18n/use-translations';
import {
  BankedPadRefund,
  BuyStationButton,
  type PanelProps,
  SectionCard,
} from './shared';

const UPGRADE_ICONS: Record<UpgradeId, IconAliaseKey> = {
  kitchen: 'kitchen',
  coldCellar: 'warehouse',
  coop: 'warehouse',
  silo: 'warehouse',
  harvester: 'truck',
  trash: 'trash',
};

export interface RefundablePanelProps extends PanelProps {
  onRefundPad?: (stationId: string) => void;
  onBuyStation?: (stationId: string) => void;
  /** True while the game clock is frozen (manual pause or drawer auto-pause). */
  isPaused?: boolean;
}

export function UpgradeList({
  state,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps) {
  const t = useTranslations();

  return (
    <div className="flex flex-col gap-3">
      {UPGRADE_ORDER.map((id) => {
        const level = state.upgrades[id];
        const maxLevel = getUpgradeMaxLevel(id);
        const isMaxed = level >= maxLevel;
        const cost = getUpgradeCost(id, level);
        const stationId = `upgrade-${id}`;
        const bank = state.purchaseBanks[stationId] ?? 0;

        return (
          <SectionCard key={id} testId={`egg-tower-upgrade-${id}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                <Icon
                  icon={UPGRADE_ICONS[id]}
                  aria-hidden
                  className="text-muted-foreground size-3.5 shrink-0"
                />
                <span className="truncate">
                  {t(`upgrades.${id}.label` as const)}
                </span>
              </span>
              <Badge variant="outline">
                {t('upgrades.level', { level, max: maxLevel })}
              </Badge>
            </div>
            <p className="text-muted-foreground text-xs">
              {t(`upgrades.${id}.description` as const)}
            </p>
            {isMaxed ? (
              <Badge variant="secondary" className="w-fit text-xs">
                {t('upgrades.maxed')}
              </Badge>
            ) : (
              <>
                <Progress
                  value={Math.min(bank, cost)}
                  max={cost}
                  aria-label={t('upgrades.saveProgress', {
                    cost: formatCurrency(cost),
                  })}
                />
                <span className="text-muted-foreground text-xs">
                  {t('upgrades.saveProgress', {
                    cost: formatCurrency(cost),
                  })}
                </span>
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
            )}
          </SectionCard>
        );
      })}
    </div>
  );
}

export function PlotList({
  state,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps) {
  const t = useTranslations();
  const coop = state.coops[0];
  if (!coop) {
    return null;
  }
  const henBank = state.purchaseBanks['add-hen'] ?? 0;
  const coopLevel = state.upgrades.coop;

  return (
    <div className="flex flex-col gap-3">
      <SectionCard testId="egg-tower-plot-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-medium">
            <Icon
              icon="warehouse"
              aria-hidden
              className="text-muted-foreground size-3.5 shrink-0"
            />
            {t('plots.active', { number: 1 })}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">
              {t('plots.coopLevel', { level: coopLevel })}
            </Badge>
            <Badge variant="outline">
              {t('plots.storage', {
                tier:
                  1 +
                  Number(state.buildings.eggStorage1) +
                  Number(state.buildings.eggStorage2),
              })}
            </Badge>
          </div>
        </div>
        <div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-xs">
          <span>
            {t('plots.hens', {
              count: coop.hens,
              capacity: getHenCapacity(coopLevel),
            })}
          </span>
          <span>
            {t('plots.eggs', {
              count: coop.eggs + coop.rotten,
              capacity: getCoopEggCapacityForBuildings(state.buildings),
            })}
          </span>
          {coop.rotten > 0 ? (
            <span className="text-error">
              {t('plots.rotten', { count: coop.rotten })}
            </span>
          ) : null}
        </div>
        <BuyStationButton
          state={state}
          stationId="add-hen"
          onBuyStation={onBuyStation}
        />
        <BankedPadRefund
          stationId="add-hen"
          bank={henBank}
          onRefundPad={onRefundPad}
        />
      </SectionCard>
    </div>
  );
}
