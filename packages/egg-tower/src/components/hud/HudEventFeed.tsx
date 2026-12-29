'use client';

import { useCallback, useRef, useState } from 'react';
import { uiConfig } from '#/config';
import type { SimulationEvent } from '#/game';
import { useTranslations } from '#/i18n/use-translations';

/**
 * Transient UI ring buffer of the three most recent notable simulation events.
 * Not persisted; fed from the shell's simulation-event callback.
 */
/** Literal translation keys owned by the event feed (under the `eggTower` namespace). */
export type HudFeedKey =
  | 'hud.feed.purchase'
  | 'hud.feed.truckArrived'
  | 'hud.feed.truckSold'
  | 'hud.feed.truckDeparted'
  | 'hud.feed.weaselAte'
  | 'hud.feed.ufoAbducted'
  | 'hud.feed.loanMilestone'
  | 'hud.feed.customerExploded'
  | 'hud.feed.dayRolled';

export interface HudFeedEntry {
  id: number;
  key: HudFeedKey;
  values?: Record<string, string | number>;
}

export type FeedAdd = (entry: Omit<HudFeedEntry, 'id'>) => void;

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
      return next.slice(-uiConfig.maxFeedEntries);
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
      return { key: 'hud.feed.purchase', values: { station: event.stationId } };
    case 'truck-arrived':
      return { key: 'hud.feed.truckArrived' };
    case 'truck-sold':
      return { key: 'hud.feed.truckSold', values: { count: event.count } };
    case 'truck-departed':
      return { key: 'hud.feed.truckDeparted' };
    case 'weasel-ate':
      return { key: 'hud.feed.weaselAte' };
    case 'ufo-abducted':
      return { key: 'hud.feed.ufoAbducted' };
    case 'loan-milestone':
      return { key: 'hud.feed.loanMilestone' };
    case 'customer-exploded':
      return { key: 'hud.feed.customerExploded' };
    case 'day-rolled':
      return { key: 'hud.feed.dayRolled', values: { day: event.day } };
    default:
      return null;
  }
}

/** Bottom-left feed of the three most recent notable events. */
export function HudEventFeed({ entries }: { entries: HudFeedEntry[] }) {
  const t = useTranslations();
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
