'use client';

import { Badge, Icon, Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { BankedPadRefund, SectionCard } from '#/components/overlays/shared';
import type { RefundablePanelProps } from '#/components/overlays/upgrade-list';
import { buildingsConfig } from '#/config';
import { LAMP_POSTS } from '#/game/progression';
import { useTranslations } from '#/i18n/use-translations';
import { LAMP_STATION_IDS } from './constants';

function LampRow({
  index,
  owned,
  bank,
  onRefundPad,
}: {
  index: number;
  owned: boolean;
  bank: number;
  onRefundPad?: (stationId: string) => void;
}) {
  const t = useTranslations();
  const stationId = LAMP_STATION_IDS[index] ?? `lamp-${index}`;

  return (
    <SectionCard testId={`egg-tower-lamp-${index}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Icon
            icon="sun"
            aria-hidden
            className="text-muted-foreground size-3.5 shrink-0"
          />
          {t('buildings.lampNumber', { number: index + 1 })}
        </span>
        <Badge variant={owned ? 'default' : 'outline'}>
          {owned ? t('buildings.lampOwned') : t('buildings.lampPurchasable')}
        </Badge>
      </div>
      {owned ? null : (
        <>
          <Progress
            value={Math.min(bank, buildingsConfig.prices.lamp)}
            max={buildingsConfig.prices.lamp}
            aria-label={t('buildings.lampPad', {
              cost: formatCurrency(buildingsConfig.prices.lamp),
            })}
          />
          <span className="text-muted-foreground text-xs">
            {t('buildings.lampPad', {
              cost: formatCurrency(buildingsConfig.prices.lamp),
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

export function LampsPanel({ state, onRefundPad }: RefundablePanelProps) {
  const t = useTranslations();
  const lampCount = Math.max(LAMP_POSTS.length, state.lamps.length);
  const ownedCount = state.lamps.filter(Boolean).length;
  const indexes = Array.from({ length: lampCount }, (_value, index) => index);

  return (
    <div className="flex flex-col gap-2">
      <span
        className="text-muted-foreground text-xs"
        data-testid="egg-tower-lamps-count"
      >
        {t('buildings.lampsCount', {
          owned: ownedCount,
          total: lampCount,
        })}
      </span>
      <div className="flex flex-col gap-3">
        {indexes.map((index) => (
          <LampRow
            key={index}
            index={index}
            owned={state.lamps[index] === true}
            bank={state.purchaseBanks[`lamp-${index}`] ?? 0}
            onRefundPad={onRefundPad}
          />
        ))}
      </div>
    </div>
  );
}
