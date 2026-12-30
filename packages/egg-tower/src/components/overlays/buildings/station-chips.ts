import type { IconAliaseKey } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { type GameState, getPurchaseStations } from '#/game';
import type { BuildingChip } from './building-item-row';
import { isStationAffordable } from './item-status';

export interface PurchaseChipOptions {
  state: GameState;
  stationId: string;
  id: string;
  icon: IconAliaseKey;
  label: string;
  onBuyStation?: (stationId: string) => void;
  /** Meta shown instead of the cost when the purchase is already complete. */
  completeMeta?: string;
  /** Static label suffix (e.g. `#1`) shown after the label. */
  metaLabel?: string;
  /** Mark the chip complete when the station is not offered (owned/maxed). */
  isCompleteWhenMissing?: boolean;
  testId?: string;
}

/**
 * Chip for one purchasable station. Offered and unlocked stations become a
 * buy action with the remaining cost (disabled when unaffordable); stations
 * marked complete stay as a static check chip.
 */
export function purchaseChip({
  state,
  stationId,
  id,
  icon,
  label,
  onBuyStation,
  completeMeta,
  metaLabel,
  isCompleteWhenMissing = true,
  testId,
}: PurchaseChipOptions): BuildingChip {
  const chipLabel = metaLabel ? `${label} ${metaLabel}` : label;
  const station = getPurchaseStations(state).find(
    (entry) => entry.id === stationId,
  );
  if (!station) {
    return {
      id,
      icon,
      label: chipLabel,
      meta: completeMeta,
      status: isCompleteWhenMissing ? 'complete' : 'locked',
      testId: testId ?? `egg-tower-chip-${stationId}`,
    };
  }
  if (station.locked) {
    return {
      id,
      icon,
      label: chipLabel,
      status: 'locked',
      testId: testId ?? `egg-tower-chip-${stationId}`,
    };
  }
  const remaining = Math.max(0, station.cost - station.bank);
  const canAfford = isStationAffordable(state, station);
  return {
    id,
    icon,
    label: chipLabel,
    meta: formatCurrency(remaining),
    status: 'purchasable',
    onSelect: onBuyStation ? () => onBuyStation(stationId) : undefined,
    disabled: !canAfford,
    testId: testId ?? `egg-tower-chip-${stationId}`,
  };
}

export interface UpgradeChipOptions {
  state: GameState;
  id: string;
  icon: IconAliaseKey;
  label: string;
  stationId: string;
  level: number;
  maxLevel: number;
  locked?: boolean;
  onBuyStation?: (stationId: string) => void;
}

/** Chip for one upgrade track level (lvl N/M with the next level's cost). */
export function upgradeChip({
  state,
  id,
  icon,
  label,
  stationId,
  level,
  maxLevel,
  locked = false,
  onBuyStation,
}: UpgradeChipOptions): BuildingChip {
  const meta = `${level} / ${maxLevel}`;
  if (locked) {
    return {
      id,
      icon,
      label,
      meta,
      status: 'locked',
      testId: `egg-tower-chip-${id}`,
    };
  }
  if (level >= maxLevel) {
    return {
      id,
      icon,
      label,
      meta,
      status: 'complete',
      testId: `egg-tower-chip-${id}`,
    };
  }
  const station = getPurchaseStations(state).find(
    (entry) => entry.id === stationId,
  );
  if (!station || station.locked) {
    return {
      id,
      icon,
      label,
      meta,
      status: 'locked',
      testId: `egg-tower-chip-${id}`,
    };
  }
  const canAfford = isStationAffordable(state, station);
  return {
    id,
    icon,
    label,
    meta: `${meta} · ${formatCurrency(station.cost - station.bank)}`,
    status: 'purchasable',
    onSelect: onBuyStation ? () => onBuyStation(stationId) : undefined,
    disabled: !canAfford,
    testId: `egg-tower-chip-${id}`,
  };
}
