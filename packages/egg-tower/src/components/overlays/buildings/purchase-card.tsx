'use client';

import { Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import {
  BuyStationButton,
  type RefundablePanelProps,
} from '#/components/overlays/shared';
import {
  getPurchaseCost,
  getPurchaseMaxLevel,
  hasNextLevel,
  isPurchaseUnlocked,
  PURCHASE_DEFINITIONS,
  type PurchaseId,
  type PurchaseRequirement,
  purchaseStationIdFor,
} from '#/game';
import {
  getCoopEggCapacityForPurchases,
  getHenCapacity,
  getSiloCapacity,
  getTrashCapacity,
} from '#/game/derived-stats';
import { useTranslations } from '#/i18n/use-translations';
import { BuildingItemRow } from './building-item-row';
import { type BuildingItemKey, getBuildingItemStatus } from './item-status';
import { whole } from './whole';

/** Node ids that the Buildings drawer has labels for. */
type DrawerPurchaseId =
  | 'barn'
  | 'silo'
  | 'cold-cellar'
  | 'chicken-area'
  | 'cattle-area'
  | 'bakery'
  | 'well'
  | 'dog-house'
  | 'dog'
  | 'pier'
  | 'duck'
  | 'fish'
  | 'trash'
  | 'data-center'
  | 'kitchen'
  | 'harvester'
  | 'egg-storage'
  | 'bread-storage'
  | 'milk-storage'
  | 'scythe';

export interface PurchaseCardDef {
  purchaseId: DrawerPurchaseId;
  /** Row key used by sorting/status (keeps the existing drawer anchors). */
  row: BuildingItemKey;
  testId: string;
  icon: Parameters<typeof BuildingItemRow>[0]['icon'];
  titleKey: string;
  descriptionKey: string;
  /** Node rendered as a child chip inside this card instead of its own row. */
  child?: DrawerPurchaseId;
}

function requirementLabel(
  requirement: PurchaseRequirement,
  t: ReturnType<typeof useTranslations>,
): string {
  if (requirement.loansPaidOff) {
    return t('buildings.lockedRequiresLoans');
  }
  if (requirement.node) {
    return t(`purchases.requires.${requirement.node}` as never);
  }
  if (requirement.stat) {
    return `${requirement.target ?? 0} ${requirement.stat}`;
  }
  return '';
}

/** First unmet requirement of the node's next level, or null when unlocked. */
export function purchaseGateLabel(
  state: RefundablePanelProps['state'],
  id: PurchaseId,
  t: ReturnType<typeof useTranslations>,
): string | null {
  if (isPurchaseUnlocked(state, id)) {
    return null;
  }
  // The registry keeps requirements in order; show the first blocked one.
  const requirements: readonly PurchaseRequirement[] =
    PURCHASE_DEFINITIONS[id].requires;
  const blocked = requirements.find((requirement) => {
    if (requirement.loansPaidOff) {
      return !isPurchaseUnlocked(state, id);
    }
    if (requirement.node) {
      return state.purchases[requirement.node] < (requirement.minLevel ?? 1);
    }
    if (requirement.stat) {
      return state.stats[requirement.stat] < (requirement.target ?? 0);
    }
    return false;
  });
  return blocked ? requirementLabel(blocked, t) : null;
}

function levelEffect(
  id: DrawerPurchaseId,
  level: number,
  state: RefundablePanelProps['state'],
): string | null {
  if (id === 'silo') {
    return `${getSiloCapacity(Math.max(1, level))}`;
  }
  if (id === 'chicken-area') {
    return `${getHenCapacity(level)}`;
  }
  if (id === 'egg-storage') {
    return `${getCoopEggCapacityForPurchases({ ...state.purchases, 'egg-storage': level })}`;
  }
  if (id === 'trash') {
    return `${getTrashCapacity(level)}`;
  }
  return null;
}

/**
 * Track-specific extra details the generic card does not cover: coop stock,
 * trash fill and the data-center loan lock.
 */
function PurchaseExtraDetails({
  state,
  id,
}: {
  state: RefundablePanelProps['state'];
  id: DrawerPurchaseId;
}) {
  const t = useTranslations();
  if (id === 'chicken-area') {
    const coop = state.coops[0];
    if (!coop?.unlocked) {
      return null;
    }
    return (
      <div
        className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-xs"
        data-testid="egg-tower-chicken-stats"
      >
        <span>
          {t('plots.hens', {
            count: whole(coop.hens),
            capacity: getHenCapacity(state.purchases['chicken-area']),
          })}
        </span>
        <span>
          {t('plots.eggs', {
            count: whole(coop.eggs + coop.rotten),
            capacity: getCoopEggCapacityForPurchases(state.purchases),
          })}
        </span>
        {coop.rotten > 0 ? (
          <span>{t('plots.rotten', { count: whole(coop.rotten) })}</span>
        ) : null}
      </div>
    );
  }
  if (id === 'trash') {
    const capacity = getTrashCapacity(state.purchases.trash);
    return (
      <div className="flex flex-col gap-1" data-testid="egg-tower-trash-fill">
        <Progress
          value={Math.min(state.buildings.trash.units, capacity)}
          max={capacity}
          aria-label={t('buildings.trashUnits', {
            units: Math.floor(state.buildings.trash.units),
            capacity,
          })}
        />
        <span className="text-muted-foreground text-xs">
          {t('buildings.trashUnits', {
            units: Math.floor(state.buildings.trash.units),
            capacity,
          })}
        </span>
      </div>
    );
  }
  if (id === 'data-center' && !isPurchaseUnlocked(state, 'data-center')) {
    return (
      <span
        className="text-muted-foreground text-xs"
        data-testid="egg-tower-datacenter-lock"
      >
        {t('buildings.lockedRequiresLoans')}
      </span>
    );
  }
  return null;
}

/**
 * One purchase track rendered as a single card: `Lv n / max` pill, next-level
 * effect delta, banked progress and one buy button. Children render as nested
 * chips so the tree stays visible without extra cards.
 */
export function PurchaseCard({
  state,
  def,
  onRefundPad,
  onBuyStation,
}: RefundablePanelProps & { def: PurchaseCardDef }) {
  const t = useTranslations();
  const level = state.purchases[def.purchaseId];
  const maxLevel = getPurchaseMaxLevel(def.purchaseId);
  const hasNext = hasNextLevel(state, def.purchaseId);
  const cost = getPurchaseCost(def.purchaseId, level);
  const stationId = purchaseStationIdFor(def.purchaseId, level);
  const bank = state.purchaseBanks[def.purchaseId] ?? 0;
  const gate = hasNext ? purchaseGateLabel(state, def.purchaseId, t) : null;
  const status = getBuildingItemStatus(state, def.row);
  const owned = level >= 1;
  const nextEffect = hasNext
    ? levelEffect(def.purchaseId, level + 1, state)
    : null;

  const child = def.child;
  const childLevel = child ? state.purchases[child] : 0;
  const childMax = child ? getPurchaseMaxLevel(child) : 0;

  return (
    <BuildingItemRow
      testId={def.testId}
      icon={def.icon}
      title={t(def.titleKey as never)}
      level={
        maxLevel > 1 ? t('upgrades.level', { level, max: maxLevel }) : undefined
      }
      status={status}
      summary={
        hasNext && nextEffect
          ? t('purchases.nextEffect', { effect: nextEffect })
          : undefined
      }
      chips={
        child
          ? [
              {
                id: `${def.testId}-child-${child}`,
                testId: `${def.testId}-child-${child}`,
                icon: 'warehouse',
                label: t(`purchases.${child}.title` as never),
                meta: `${childLevel} / ${childMax}`,
                status: !hasNextLevel(state, child)
                  ? 'complete'
                  : isPurchaseUnlocked(state, child)
                    ? 'purchasable'
                    : 'locked',
                onSelect:
                  onBuyStation && isPurchaseUnlocked(state, child)
                    ? () =>
                        onBuyStation(purchaseStationIdFor(child, childLevel))
                    : undefined,
                disabled:
                  !hasNextLevel(state, child) ||
                  !isPurchaseUnlocked(state, child),
              },
            ]
          : []
      }
      details={
        <>
          <span className="text-muted-foreground text-xs">
            {t(def.descriptionKey as never)}
          </span>
          {hasNext ? (
            gate ? (
              <span
                className="text-muted-foreground text-xs"
                data-testid={`${def.testId}-gate`}
              >
                {gate}
              </span>
            ) : (
              <>
                <Progress
                  value={Math.min(bank, cost ?? 0)}
                  max={cost ?? 1}
                  aria-label={t('upgrades.saveProgress', {
                    cost: formatCurrency(cost ?? 0),
                  })}
                />
                <span className="text-muted-foreground text-xs">
                  {t('upgrades.saveProgress', {
                    cost: formatCurrency(cost ?? 0),
                  })}
                </span>
                <BuyStationButton
                  state={state}
                  stationId={stationId}
                  onBuyStation={onBuyStation}
                />
                {onRefundPad ? (
                  <button
                    type="button"
                    onClick={() => onRefundPad(def.purchaseId)}
                    data-testid={`egg-tower-${def.row}-refund`}
                  >
                    {t('buildings.refundLabel', {
                      amount: formatCurrency(bank),
                    })}
                  </button>
                ) : null}
              </>
            )
          ) : (
            <span className="text-muted-foreground text-xs">
              {maxLevel > 1 ? t('upgrades.maxed') : t('buildings.owned')}
            </span>
          )}
          <PurchaseExtraDetails state={state} id={def.purchaseId} />
          {owned && child ? (
            <span className="text-muted-foreground text-xs">
              {t(`purchases.${child}.description` as never)}
            </span>
          ) : null}
        </>
      }
    />
  );
}

export type { DrawerPurchaseId };
