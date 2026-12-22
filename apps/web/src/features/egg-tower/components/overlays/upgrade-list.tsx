'use client';

import { Badge, Icon, type IconAliaseKey, Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { useTranslations } from 'next-intl';
import {
  getCoopEggCapacity,
  getHenCapacity,
  getUpgradeCost,
  getUpgradeMaxLevel,
  UPGRADE_ORDER,
  type UpgradeId,
} from '../../game';
import { BankedPadRefund, type PanelProps, SectionCard } from './shared';

const UPGRADE_ICONS: Record<UpgradeId, IconAliaseKey> = {
  worker: 'basket',
  market: 'store',
  kitchen: 'kitchen',
  coldCellar: 'warehouse',
  irrigation: 'flask',
  guardDog: 'heart',
  bakery: 'fire',
  dairy: 'mugHot',
};

export interface RefundablePanelProps extends PanelProps {
  onRefundPad?: (stationId: string) => void;
}

export function UpgradeList({ state, onRefundPad }: RefundablePanelProps) {
  const t = useTranslations('eggTower');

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

export function PlotList({ state, onRefundPad }: RefundablePanelProps) {
  const t = useTranslations('eggTower');
  const coop = state.coops[0];
  if (!coop) {
    return null;
  }
  const henBank = state.purchaseBanks['coop-0-hen'] ?? 0;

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
            {coop.unlocked
              ? t('plots.active', { number: 1 })
              : t('plots.locked', { number: 1 })}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {coop.unlocked ? (
              <>
                <Badge variant="outline">
                  {t('plots.quota', { level: coop.quotaLevel })}
                </Badge>
                <Badge variant="outline">
                  {t('plots.storage', { level: coop.storageLevel })}
                </Badge>
              </>
            ) : (
              <Badge variant="outline">{formatCurrency(coop.bank)}</Badge>
            )}
          </div>
        </div>
        {coop.unlocked ? (
          <div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-xs">
            <span>
              {t('plots.hens', {
                count: coop.hens,
                capacity: getHenCapacity(coop.quotaLevel),
              })}
            </span>
            <span>
              {t('plots.eggs', {
                count: coop.eggs + coop.rotten,
                capacity: getCoopEggCapacity(coop.storageLevel),
              })}
            </span>
            {coop.rotten > 0 ? (
              <span className="text-error">
                {t('plots.rotten', { count: coop.rotten })}
              </span>
            ) : null}
          </div>
        ) : null}
        <BankedPadRefund
          stationId="coop-0-hen"
          bank={henBank}
          onRefundPad={onRefundPad}
        />
        <BankedPadRefund
          stationId="coop-0-quota"
          bank={coop.quotaBank}
          onRefundPad={onRefundPad}
        />
        <BankedPadRefund
          stationId="coop-0-storage"
          bank={coop.storageBank}
          onRefundPad={onRefundPad}
        />
        {coop.unlocked ? null : (
          <BankedPadRefund
            stationId="plot-0"
            bank={coop.bank}
            onRefundPad={onRefundPad}
          />
        )}
      </SectionCard>
    </div>
  );
}
