'use client';

import { Icon } from '@maw/ui-lib';
import { useCallback, useEffect, useRef, useState } from 'react';
import { uiConfig } from '#/config';
import type { SimulationEvent } from '#/game';
import { useTranslations } from '#/i18n/use-translations';

/**
 * Transient UI ring buffer of the most recent notable simulation events
 * (session only, not persisted; fed from the shell's simulation-event
 * callback). The bottom bar shows the newest entry in a compact pill; clicking
 * it opens the full scrollable history.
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

/**
 * Bottom-bar left group: a single-line pill showing only the newest event.
 * Clicking it opens the session history as a scrollable list (newest first).
 */
export function HudEventFeed({ entries }: { entries: HudFeedEntry[] }) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const newest = entries.at(-1);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  return (
    <div
      ref={containerRef}
      className="pointer-events-auto relative min-w-0"
      data-testid="egg-tower-event-feed"
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-label={t(isOpen ? 'hud.history.close' : 'hud.history.open')}
        title={t(isOpen ? 'hud.history.close' : 'hud.history.open')}
        onClick={() => setIsOpen((open) => !open)}
        data-testid="egg-tower-event-feed-pill"
        className="flex max-w-full min-w-0 items-center gap-1.5 rounded-lg px-1.5 py-1 text-left text-[11px] transition-colors hover:bg-foreground/10 sm:max-w-64"
      >
        <Icon
          icon="chevronUp"
          aria-hidden
          className={`size-3 shrink-0 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
        <span
          className={`truncate ${
            newest ? 'text-foreground' : 'text-muted-foreground'
          }`}
          data-testid="egg-tower-event-feed-latest"
        >
          {newest
            ? t(newest.key as never, newest.values as never)
            : t('hud.history.empty')}
        </span>
      </button>
      {isOpen ? (
        <div
          data-testid="egg-tower-event-history"
          className="bg-background/95 absolute bottom-full left-0 z-30 mb-1 w-64 max-w-[calc(100vw-1.5rem)] rounded-xl border p-1.5 shadow-lg backdrop-blur-sm"
        >
          <div className="text-muted-foreground px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wide">
            {t('hud.history.title')}
          </div>
          {entries.length === 0 ? (
            <p className="text-muted-foreground px-1.5 py-1 text-[11px]">
              {t('hud.history.empty')}
            </p>
          ) : (
            <ol className="flex max-h-56 flex-col gap-0.5 overflow-y-auto pr-0.5">
              {[...entries].reverse().map((entry) => (
                <li
                  key={entry.id}
                  className="hover:bg-muted/60 truncate rounded-md px-1.5 py-1 text-[11px]"
                  data-testid="egg-tower-event-feed-entry"
                >
                  {t(entry.key as never, entry.values as never)}
                </li>
              ))}
            </ol>
          )}
        </div>
      ) : null}
    </div>
  );
}
