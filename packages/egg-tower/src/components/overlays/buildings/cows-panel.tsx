'use client';

import { Badge, Icon, Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { BankedPadRefund, SectionCard } from '#/components/overlays/shared';
import type { RefundablePanelProps } from '#/components/overlays/upgrade-list';
import { buildingsConfig } from '#/config';
import { getDairyCost } from '#/game/derived-stats';
import { useTranslations } from '#/i18n/use-translations';
import { CATTLE_AREA_STATION_ID, COW_STATION_ID } from './constants';
import { MilkStorageTiers } from './storage-tiers';

export function CowsPanel({ state, onRefundPad }: RefundablePanelProps) {
  const t = useTranslations();
  const dairy = state.buildings.dairy;
  const isBuilt = dairy.built;
  const isFull = dairy.cows >= buildingsConfig.dairy.maxCows;
  const dairyCost = getDairyCost(isBuilt ? dairy.level : 0);
  const bank = state.purchaseBanks[COW_STATION_ID] ?? 0;
  const dairyBank = state.buildings.dairy.bank;

  return (
    <SectionCard testId="egg-tower-cows-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Icon
            icon="heart"
            aria-hidden
            className="text-muted-foreground size-3.5 shrink-0"
          />
          {t('buildings.cattleArea')}
        </span>
        <Badge variant="outline">
          {t('buildings.cows', {
            count: dairy.cows,
            max: buildingsConfig.dairy.maxCows,
          })}
        </Badge>
      </div>
      <span className="text-muted-foreground text-xs">
        {isBuilt
          ? t('buildings.cattleBuilt', { level: dairy.level })
          : t('buildings.cattleNotBuilt')}
      </span>
      {isBuilt ? (
        <>
          {isFull ? (
            <Badge variant="secondary" className="w-fit text-xs">
              {t('buildings.cowsMaxed')}
            </Badge>
          ) : (
            <>
              <Progress
                value={Math.min(bank, buildingsConfig.prices.cow)}
                max={buildingsConfig.prices.cow}
                aria-label={t('buildings.cowPad', {
                  cost: formatCurrency(buildingsConfig.prices.cow),
                })}
              />
              <span className="text-muted-foreground text-xs">
                {t('buildings.cowPad', {
                  cost: formatCurrency(buildingsConfig.prices.cow),
                })}
              </span>
              <BankedPadRefund
                stationId={COW_STATION_ID}
                bank={bank}
                onRefundPad={onRefundPad}
              />
            </>
          )}
          <MilkStorageTiers state={state} onRefundPad={onRefundPad} />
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
          <BankedPadRefund
            stationId={CATTLE_AREA_STATION_ID}
            bank={dairyBank}
            onRefundPad={onRefundPad}
          />
        </>
      )}
    </SectionCard>
  );
}

/** Two one-time storage tiers per specialty building. */
