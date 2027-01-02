'use client';

import { Badge, Icon, type IconAliaseKey } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import {
  type GameState,
  getPurchaseCost,
  hasNextLevel,
  isPurchaseUnlocked,
  purchaseStationIdFor,
} from '#/game';
import type { AutomationId } from '#/game/progression';
import { useTranslations } from '#/i18n/use-translations';
import { type PanelProps, SectionCard } from './shared';

interface CompanionDef {
  id: 'cat' | 'dog';
  icon: IconAliaseKey;
  /** Automation hire id for the cat; the dog is a purchase node. */
  automationId?: AutomationId;
  purchaseId?: 'dog';
}

const COMPANIONS: readonly CompanionDef[] = [
  { id: 'cat', icon: 'heart', automationId: 'cat' },
  { id: 'dog', icon: 'heart', purchaseId: 'dog' },
];

/**
 * Animals that live on the farm for company rather than work. The cat is a
 * zero-wage hire (kept on its own automation record); the dog is a purchase
 * node gated on the dog house, so it buys through the same station path as
 * other purchase tracks.
 */
export function CompanionsPanel({
  state,
  onFireEmployee,
  onBuyStation,
  onRefundPad,
}: PanelProps & {
  onFireEmployee?: (id: AutomationId) => void;
  onBuyStation?: (stationId: string) => void;
  onRefundPad?: (stationId: string) => void;
}) {
  const t = useTranslations();
  return (
    <div
      className="flex flex-col gap-3"
      data-testid="egg-tower-companions-panel"
    >
      {COMPANIONS.map((companion) => {
        if (companion.automationId) {
          const hired = state.automation[companion.automationId];
          return (
            <SectionCard
              key={companion.id}
              testId={`egg-tower-companion-${companion.id}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                  <Icon
                    icon={companion.icon}
                    aria-hidden
                    className="text-muted-foreground size-3.5 shrink-0"
                  />
                  <span className="truncate">
                    {t(`automation.${companion.id}.label` as never)}
                  </span>
                </span>
                <Badge variant={hired ? 'default' : 'outline'}>
                  {hired ? t('automation.active') : t('automation.locked')}
                </Badge>
              </div>
              <p className="text-muted-foreground text-xs">
                {t(`automation.${companion.id}.description` as never)}
              </p>
              {hired && onFireEmployee ? (
                <button
                  type="button"
                  onClick={() => {
                    if (companion.automationId) {
                      onFireEmployee(companion.automationId);
                    }
                  }}
                  data-testid={`egg-tower-companion-${companion.id}-fire`}
                  className="text-muted-foreground hover:text-foreground w-fit cursor-pointer text-xs underline"
                >
                  {t('automation.fire')}
                </button>
              ) : null}
            </SectionCard>
          );
        }
        const purchaseId = companion.purchaseId ?? 'dog';
        const level = state.purchases[purchaseId];
        const owned = level >= 1;
        const nextCost = hasNextLevel(state, purchaseId)
          ? getPurchaseCost(purchaseId, level)
          : null;
        const unlocked = isPurchaseUnlocked(state, purchaseId);
        const stationId = purchaseStationIdFor(purchaseId, level);
        const bank = state.purchaseBanks[purchaseId] ?? 0;
        const remaining = Math.max(0, (nextCost ?? 0) - bank);
        const affordable = state.coins + 0.005 >= remaining;
        return (
          <SectionCard
            key={companion.id}
            testId={`egg-tower-companion-${companion.id}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                <Icon
                  icon={companion.icon}
                  aria-hidden
                  className="text-muted-foreground size-3.5 shrink-0"
                />
                <span className="truncate">
                  {t(`purchases.${purchaseId}.title` as never)}
                </span>
              </span>
              <Badge variant={owned ? 'default' : 'outline'}>
                {owned ? t('purchases.tree.owned') : t('purchases.tree.locked')}
              </Badge>
            </div>
            <p className="text-muted-foreground text-xs">
              {t(`purchases.${purchaseId}.description` as never)}
            </p>
            {owned ? null : !unlocked ? (
              <p
                className="text-muted-foreground text-xs"
                data-testid={`egg-tower-companion-${companion.id}-lock`}
              >
                {t('purchases.requires.dog-house')}
              </p>
            ) : (
              <>
                <span className="text-muted-foreground text-xs tabular-nums">
                  {formatCurrency(nextCost ?? 0)}
                </span>
                {bank > 0 ? (
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {t('purchases.tree.banked', {
                      amount: formatCurrency(bank),
                    })}
                  </span>
                ) : null}
                <button
                  type="button"
                  disabled={!affordable || !onBuyStation}
                  onClick={() => onBuyStation?.(stationId)}
                  data-testid={`egg-tower-companion-${companion.id}-buy`}
                  className="bg-primary text-primary-foreground w-fit cursor-pointer rounded-md px-2 py-1 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t('purchases.buy', {
                    cost: formatCurrency(nextCost ?? 0),
                  })}
                </button>
                {bank > 0 && onRefundPad ? (
                  <button
                    type="button"
                    onClick={() => onRefundPad(purchaseId)}
                    data-testid={`egg-tower-companion-${companion.id}-refund`}
                    className="text-muted-foreground hover:text-foreground w-fit cursor-pointer text-xs underline"
                  >
                    {t('purchases.refund')}
                  </button>
                ) : null}
              </>
            )}
          </SectionCard>
        );
      })}
    </div>
  );
}

export type { GameState };
