'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useRef, useState } from 'react';
import type { SimulationEvent } from '../../game';

/**
 * Transient UI ring buffer of the three most recent notable simulation events.
 * Not persisted; fed from the shell's simulation-event callback.
 */
export interface HudFeedEntry {
  id: number;
  key: string;
  values?: Record<string, string | number>;
}

export type FeedAdd = (entry: Omit<HudFeedEntry, 'id'>) => void;

const MAX_FEED_ENTRIES = 3;

/**
 * Hook owning the event-feed ring buffer. Returns the current entries and a
 * stable `push` callback the shell can call with each notable event.
 */
export function useEventFeed(): {
  entries: HudFeedEntry[];
  push: FeedAdd;
} {
  const [entries, setEntries] = useState<HudFeedEntry[]>([]);
  const idRef = useRef(1);
  const push = useCallback<FeedAdd>((entry) => {
    setEntries((previous) => {
      const next = [...previous, { ...entry, id: idRef.current++ }];
      return next.slice(-MAX_FEED_ENTRIES);
    });
  }, []);
  return { entries, push };
}

/** Maps a simulation event to a feed entry, or null when not notable. */
export function eventToFeedEntry(
  event: SimulationEvent,
): Omit<HudFeedEntry, 'id'> | null {
  switch (event.type) {
    case 'purchase-complete':
      return { key: 'feed.purchase', values: { station: event.stationId } };
    case 'truck-arrived':
      return { key: 'feed.truckArrived' };
    case 'truck-sold':
      return { key: 'feed.truckSold', values: { count: event.count } };
    case 'truck-departed':
      return { key: 'feed.truckDeparted' };
    case 'weasel-ate':
      return { key: 'feed.weaselAte' };
    case 'loan-milestone':
      return { key: 'feed.loanMilestone' };
    case 'customer-exploded':
      return { key: 'feed.customerExploded' };
    case 'day-rolled':
      return { key: 'feed.dayRolled', values: { day: event.day } };
    default:
      return null;
  }
}

/** Bottom-left feed of the three most recent notable events. */
export function HudEventFeed({ entries }: { entries: HudFeedEntry[] }) {
  const t = useTranslations('eggTower');
  if (entries.length === 0) {
    return null;
  }
  return (
    <ol
      className="pointer-events-none flex w-56 flex-col gap-1"
      data-testid="egg-tower-event-feed"
      reversed
    >
      {[...entries].reverse().map((entry) => (
        <li
          key={entry.id}
          className="bg-background/80 truncate rounded-md px-2 py-1 text-[11px] shadow-sm backdrop-blur-sm"
          data-testid="egg-tower-event-feed-entry"
        >
          {t(entry.key as never, entry.values as never)}
        </li>
      ))}
    </ol>
  );
}
