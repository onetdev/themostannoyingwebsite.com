import { formatCurrency } from '@maw/utils/formatter';
import type { PurchaseStation } from '../../game';

export interface StationLabel {
  title: string;
  cost: string;
  lockedLabel?: string;
}

export type StationTitleResolver = (station: PurchaseStation) => {
  title: string;
  lockedLabel?: string;
};

function formatCost(cost: number): string {
  // Pad labels always show a whole-dollar amount; round up so a partially
  // funded pad never from below.
  return formatCurrency(Math.ceil(cost), 'USD', 'en-US').replace(/\.00$/, '');
}

export function makeStationFormatter(
  resolveTitle?: StationTitleResolver,
): (station: PurchaseStation) => StationLabel {
  return (station) => {
    const remaining = Math.max(0, station.cost - station.bank);
    const resolved = resolveTitle
      ? resolveTitle(station)
      : { title: station.id };
    return {
      title: resolved.title,
      cost: formatCost(remaining),
      lockedLabel: resolved.lockedLabel,
    };
  };
}
