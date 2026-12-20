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
import { type PanelProps, SectionCard } from './shared';

const UPGRADE_ICONS: Record<UpgradeId, IconAliaseKey> = {
  worker: 'basket',
  market: 'store',
  kitchen: 'kitchen',
  queue: 'peopleLine',
  coldCellar: 'warehouse',
  irrigation: 'flask',
  guardDog: 'heart',
  marketing: 'tags',
  bakery: 'fire',
  dairy: 'mugHot',
};

export function UpgradeList({ state }: PanelProps) {
  const t = useTranslations('eggTower');

  return (
    <div className="flex flex-col gap-3">
      {UPGRADE_ORDER.map((id) => {
        const level = state.upgrades[id];
        const maxLevel = getUpgradeMaxLevel(id);
        const isMaxed = level >= maxLevel;
        const cost = getUpgradeCost(id, level);
        const bank = state.purchaseBanks[`upgrade-${id}`] ?? 0;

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
              </>
            )}
          </SectionCard>
        );
      })}
    </div>
  );
}

export function PlotList({ state }: PanelProps) {
  const t = useTranslations('eggTower');

  return (
    <div className="flex flex-col gap-3">
      {state.coops.map((coop, index) => (
        <SectionCard key={coop.id} testId={`egg-tower-plot-${index}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-medium">
              <Icon
                icon="warehouse"
                aria-hidden
                className="text-muted-foreground size-3.5 shrink-0"
              />
              {coop.unlocked
                ? t('plots.active', { number: index + 1 })
                : t('plots.locked', { number: index + 1 })}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {coop.unlocked ? (
                <Badge variant="outline">
                  {t('plots.quota', { level: coop.quotaLevel })}
                </Badge>
              ) : null}
              {coop.unlocked ? (
                <Badge variant="outline">
                  {t('plots.storage', { level: coop.storageLevel })}
                </Badge>
              ) : null}
              {coop.unlocked ? null : (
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
        </SectionCard>
      ))}
    </div>
  );
}
