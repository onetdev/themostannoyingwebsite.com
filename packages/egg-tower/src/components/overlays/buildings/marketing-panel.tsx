'use client';

import { Badge, Icon, Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { BankedPadRefund, SectionCard } from '#/components/overlays/shared';
import type { RefundablePanelProps } from '#/components/overlays/upgrade-list';
import { economyConfig } from '#/config';
import { useTranslations } from '#/i18n/use-translations';
import { MARKETING_STATION_ID } from './constants';

const MARKETING_BANK_IDS = [MARKETING_STATION_ID, 'upgrade-marketing'];

function resolveBankedStationId(
  banks: Record<string, number>,
  candidates: readonly string[],
): string {
  return (
    candidates.find((id) => (banks[id] ?? 0) > 0) ??
    candidates[0] ??
    MARKETING_STATION_ID
  );
}

export function MarketingPanel({ state, onRefundPad }: RefundablePanelProps) {
  const t = useTranslations();
  const stationId = resolveBankedStationId(
    state.purchaseBanks,
    MARKETING_BANK_IDS,
  );
  const bank = state.purchaseBanks[stationId] ?? 0;
  const isActive = state.marketingRemaining > 0;
  const secondsLeft = Math.ceil(state.marketingRemaining);

  return (
    <SectionCard testId="egg-tower-marketing-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Icon
            icon="tags"
            aria-hidden
            className="text-muted-foreground size-3.5 shrink-0"
          />
          {t('buildings.marketing')}
        </span>
        <Badge variant={isActive ? 'default' : 'outline'}>
          {isActive
            ? t('buildings.marketingActive', { seconds: secondsLeft })
            : formatCurrency(economyConfig.marketing.cost)}
        </Badge>
      </div>
      <p className="text-muted-foreground text-xs">
        {t('buildings.marketingDescription')}
      </p>
      {isActive ? (
        <Progress
          value={secondsLeft}
          max={economyConfig.marketing.durationSeconds}
          aria-label={t('buildings.marketingActive', { seconds: secondsLeft })}
        />
      ) : (
        <>
          <span className="text-muted-foreground text-xs">
            {t('buildings.marketingIdle')}
          </span>
          <Progress
            value={Math.min(bank, economyConfig.marketing.cost)}
            max={economyConfig.marketing.cost}
            aria-label={t('buildings.marketingPad', {
              cost: formatCurrency(economyConfig.marketing.cost),
            })}
          />
          <span className="text-muted-foreground text-xs">
            {t('buildings.marketingPad', {
              cost: formatCurrency(economyConfig.marketing.cost),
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
}
