'use client';

import { Badge } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import {
  BankedPadRefund,
  BuyStationButton,
  type PanelProps,
} from '#/components/overlays/shared';
import type { RefundablePanelProps } from '#/components/overlays/upgrade-list';
import { getStorageTierCost } from '#/game/derived-stats';
import { useTranslations } from '#/i18n/use-translations';

function StorageTierRows({
  kind,
  tiers,
  onRefundPad,
  onBuyStation,
  state,
}: {
  kind: 'egg-storage' | 'bread-storage' | 'milk-storage';
  tiers: readonly [boolean, boolean];
  onRefundPad?: (stationId: string) => void;
  onBuyStation?: (stationId: string) => void;
  state: PanelProps['state'];
}) {
  const t = useTranslations();

  return (
    <div className="flex flex-col gap-1" data-testid={`egg-tower-${kind}`}>
      <span className="text-muted-foreground text-xs">
        {t(`buildings.storage.${kind}` as never)}
      </span>
      {([1, 2] as const).map((tier) => (
        <TierRow
          key={tier}
          kind={kind}
          tier={tier}
          owned={tiers[tier - 1] ?? false}
          bank={state.purchaseBanks[`${kind}-${tier}`] ?? 0}
          onRefundPad={onRefundPad}
          onBuyStation={onBuyStation}
          state={state}
        />
      ))}
    </div>
  );
}

function TierRow({
  state,
  kind,
  tier,
  owned,
  bank,
  onRefundPad,
  onBuyStation,
}: {
  state: PanelProps['state'];
  kind: 'egg-storage' | 'bread-storage' | 'milk-storage';
  tier: 1 | 2;
  owned: boolean;
  bank: number;
  onRefundPad?: (stationId: string) => void;
  onBuyStation?: (stationId: string) => void;
}) {
  const t = useTranslations();
  const cost = getStorageTierCost(tier);
  const stationId = `${kind}-${tier}`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-muted-foreground text-xs">
        {t('buildings.storageTier', { number: tier })}
      </span>
      {owned ? (
        <Badge variant="default" className="text-xs">
          {t('buildings.storageOwned')}
        </Badge>
      ) : (
        <span className="text-muted-foreground text-xs">
          {t('buildings.storagePad', { cost: formatCurrency(cost) })}
        </span>
      )}
      {owned ? null : (
        <>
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
    </div>
  );
}

export function EggStorageTiers({
  state,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps) {
  return (
    <StorageTierRows
      kind="egg-storage"
      state={state}
      tiers={[state.buildings.eggStorage1, state.buildings.eggStorage2]}
      onRefundPad={onRefundPad}
      onBuyStation={onBuyStation}
    />
  );
}

export function BreadStorageTiers({
  state,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps) {
  if (!state.buildings.bakery) {
    return null;
  }
  return (
    <StorageTierRows
      kind="bread-storage"
      state={state}
      tiers={[state.buildings.breadStorage1, state.buildings.breadStorage2]}
      onRefundPad={onRefundPad}
      onBuyStation={onBuyStation}
    />
  );
}

export function MilkStorageTiers({
  state,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps) {
  return (
    <StorageTierRows
      kind="milk-storage"
      state={state}
      tiers={[state.buildings.milkStorage1, state.buildings.milkStorage2]}
      onRefundPad={onRefundPad}
      onBuyStation={onBuyStation}
    />
  );
}

/** One-time buildings (well, dog house, pier) and the trash can capacity. */
