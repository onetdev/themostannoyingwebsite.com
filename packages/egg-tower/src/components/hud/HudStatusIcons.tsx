'use client';

import {
  Icon,
  type IconAliaseKey,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@maw/ui-lib';
import { economyConfig } from '#/config';
import { type GameState, getQueueCustomers } from '#/game';
import {
  getCoopEggCapacityForBuildings,
  getDerivedStats,
  getMilkStorageCapacity,
} from '#/game/derived-stats';
import { useTranslations } from '#/i18n/use-translations';

/** A single bottom-right status condition. */
export type HudStatusId =
  | 'no-wheat'
  | 'queue-full'
  | 'egg-storage-full'
  | 'truck-parking'
  | 'dairy-full'
  | 'marketing-active';

export interface HudStatusFlag {
  id: HudStatusId;
  tone: 'red' | 'green';
  /** True when the icon should flash (marketing timer running out). */
  flashes?: boolean;
}

const STATUS_ICON: Record<HudStatusId, IconAliaseKey> = {
  'no-wheat': 'basket',
  'queue-full': 'peopleLine',
  'egg-storage-full': 'egg',
  'truck-parking': 'truck',
  'dairy-full': 'store',
  'marketing-active': 'chartLine',
};

/**
 * Pure derivation of the six bottom-right status icons. Exported so tests and
 * the overlay can check the same conditions without mounting the HUD.
 */
export function deriveStatusFlags(state: GameState): HudStatusFlag[] {
  const derived = getDerivedStats(state.upgrades);
  const flags: HudStatusFlag[] = [];

  const silo = state.buildings.silo;
  const hasLayingHens = state.coops.some(
    (coop) => coop.unlocked && coop.hens > 0,
  );
  const hasNoWheat = hasLayingHens && (!silo.built || silo.wheat <= 0.01);
  if (hasNoWheat) {
    flags.push({ id: 'no-wheat', tone: 'red' });
  }

  const queued = getQueueCustomers(state.market.customers).length;
  if (queued >= derived.queueCapacity) {
    flags.push({ id: 'queue-full', tone: 'red' });
  }

  const coopEggCapacity = getCoopEggCapacityForBuildings(state.buildings);
  const eggStorageFull = state.coops.some(
    (coop) => coop.unlocked && coop.eggs >= coopEggCapacity,
  );
  if (eggStorageFull) {
    flags.push({ id: 'egg-storage-full', tone: 'red' });
  }

  if (state.truck.phase === 'parked' || state.truck.phase === 'loading') {
    flags.push({ id: 'truck-parking', tone: 'green' });
  }

  const milkCapacity = getMilkStorageCapacity(state.buildings);
  if (
    state.buildings.dairy.built &&
    state.buildings.dairy.milk >= milkCapacity
  ) {
    flags.push({ id: 'dairy-full', tone: 'red' });
  }

  if (state.marketingRemaining > 0) {
    const isRunningOut =
      state.marketingRemaining <= economyConfig.marketing.durationSeconds * 0.2;
    flags.push({
      id: 'marketing-active',
      tone: 'green',
      flashes: isRunningOut,
    });
  }
  return flags;
}

/** Bottom-bar right conditional status icon group (hidden when inactive). */
export function HudStatusIcons({ state }: { state: GameState }) {
  const t = useTranslations();
  const flags = deriveStatusFlags(state);
  if (flags.length === 0) {
    return null;
  }
  return (
    <div
      className="pointer-events-auto flex shrink-0 flex-nowrap items-center justify-end gap-1.5"
      data-testid="egg-tower-status-icons"
    >
      {flags.map((flag) => {
        const label = t(`hud.status.${flag.id}` as const);
        return (
          <Tooltip key={flag.id}>
            <TooltipTrigger
              aria-label={label}
              data-testid={`egg-tower-status-${flag.id}`}
              data-tone={flag.tone}
              data-flashing={flag.flashes ? 'true' : 'false'}
              className={`flex size-7 shrink-0 items-center justify-center rounded-full shadow-sm ${
                flag.tone === 'red'
                  ? 'bg-destructive/90 text-white'
                  : 'bg-emerald-600/90 text-white'
              } ${flag.flashes ? 'animate-pulse' : ''}`}
            >
              <Icon
                icon={STATUS_ICON[flag.id]}
                aria-hidden
                className="size-3.5"
              />
            </TooltipTrigger>
            <TooltipContent side="top">{label}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
