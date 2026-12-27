import { formatCurrency } from '@maw/utils/formatter';
import type { SimulationEvent } from '../game';

type Translate = (
  key: never,
  values?: Record<string, string | number>,
) => string;

/**
 * Picks the last announcement-worthy event in a tick's event list and returns
 * its localized text, or null when nothing needs announcing. Extracted from
 * the shell so its event handler stays small.
 */
export function getAnnouncementForEvents(
  events: readonly SimulationEvent[],
  t: Translate,
): string | null {
  let message: string | null = null;
  for (const event of events) {
    if (event.type === 'truck-arrived') {
      message = t('truck.arrived' as never);
    } else if (event.type === 'truck-sold') {
      message = t('announcements.truckSold' as never, {
        count: event.count,
        amount: formatCurrency(event.wallet),
      });
    } else if (event.type === 'loan-milestone') {
      message = t('announcements.milestone' as never, {
        name: t(`loan.milestone.${event.milestoneId}` as never),
      });
    }
  }
  return message;
}
