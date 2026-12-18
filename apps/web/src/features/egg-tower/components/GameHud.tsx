'use client';

import { Badge, Icon } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import {
  type GameState,
  getDerivedStats,
  getFrontCustomer,
  getQueueCustomers,
} from '../game';

export function GameHud({ state }: { state: GameState }) {
  const t = useTranslations('eggTower');
  const derived = getDerivedStats(state.upgrades);
  const carried = state.worker.carriedRaw + state.worker.carriedCooked;
  const front = getFrontCustomer(state.market);
  const queued = getQueueCustomers(state.market.customers).length;
  const standCount = state.market.stand.raw + state.market.stand.cooked;

  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 p-3">
        <div className="bg-background/80 flex flex-wrap items-center gap-2 rounded-lg px-3 py-1.5 text-sm shadow-sm backdrop-blur-sm">
          <Icon icon="coins" aria-hidden />
          <span className="font-semibold" data-testid="egg-tower-coins">
            {state.coins}
          </span>
          <span className="text-muted-foreground">{t('hud.coins')}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="bg-background/80 rounded-lg px-3 py-1.5 text-sm shadow-sm backdrop-blur-sm">
            {t('hud.queue', {
              count: queued,
              capacity: derived.queueCapacity,
            })}
          </div>
          <div className="bg-background/80 rounded-lg px-3 py-1.5 text-sm shadow-sm backdrop-blur-sm">
            {t('hud.carrying', { count: carried, capacity: derived.capacity })}
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 p-3">
        <div className="bg-background/80 flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs shadow-sm backdrop-blur-sm">
          <span>
            {t('hud.rawEggs')}: {state.worker.carriedRaw}
          </span>
          <span>
            {t('hud.cookedEggs')}: {state.worker.carriedCooked}
          </span>
          <span>
            {t('hud.stand', {
              count: standCount,
              capacity: derived.queueStandCapacity,
            })}
          </span>
        </div>
        <Badge variant="secondary" className="text-xs">
          {front
            ? t('hud.customer', { remaining: front.remaining })
            : t('hud.noCustomer')}
        </Badge>
      </div>
    </>
  );
}
