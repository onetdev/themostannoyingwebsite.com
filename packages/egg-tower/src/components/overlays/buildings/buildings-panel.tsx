'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@maw/ui-lib';
import { type ReactNode, useState } from 'react';
import type { PanelProps } from '#/components/overlays/shared';
import { useTranslations } from '#/i18n/use-translations';
import { BakeryCard } from './bakery-card';
import { BarnCard } from './barn-card';
import { ChickenAreaCard } from './chicken-area-card';
import { ColdCellarCard } from './cold-cellar-card';
import { CowsPanel } from './cows-panel';
import {
  type BuildingItemKey,
  type BuildingsTab,
  FARM_TAB_ITEMS,
  getBuildingItemStatus,
  hasActionableBuildingsTab,
  STRUCTURES_TAB_ITEMS,
  sortByItemStatus,
} from './item-status';
import { LampsPanel } from './lamps-panel';
import { OneTimeRow, TrashCard } from './one-time-panel';
import { SiloCard } from './silo-card';
import { TowerPanel } from './tower-panel';

export { BakeryCard } from './bakery-card';
export { BarnCard } from './barn-card';
export { ChickenAreaCard } from './chicken-area-card';
export { ColdCellarCard } from './cold-cellar-card';
export * from './constants';
export { CowsPanel } from './cows-panel';
export { LampsPanel } from './lamps-panel';
export { OneTimePanel, OneTimeRow, TrashCard } from './one-time-panel';
export { SiloCard } from './silo-card';
export { TowerPanel } from './tower-panel';

const TABS: readonly BuildingsTab[] = ['farm', 'structures', 'extras'];

/** Orders a tab's items purchasable -> locked -> complete. */
function sortedKeys(
  state: PanelProps['state'],
  keys: readonly BuildingItemKey[],
): BuildingItemKey[] {
  return sortByItemStatus(
    keys.map((key) => ({ key, status: getBuildingItemStatus(state, key) })),
  ).map((entry) => entry.key);
}

type RefundProps = PanelProps & {
  onRefundPad?: (stationId: string) => void;
  onBuyStation?: (stationId: string) => void;
};

function renderFarmItem(key: BuildingItemKey, props: RefundProps): ReactNode {
  switch (key) {
    case 'barn':
      return <BarnCard key={key} {...props} />;
    case 'silo':
      return <SiloCard key={key} {...props} />;
    case 'cold-cellar':
      return <ColdCellarCard key={key} {...props} />;
    case 'chicken-area':
      return <ChickenAreaCard key={key} {...props} />;
    case 'cattle-area':
      return <CowsPanel key={key} {...props} />;
    case 'bakery':
      return <BakeryCard key={key} {...props} />;
    default:
      return null;
  }
}

function renderStructureItem(
  key: BuildingItemKey,
  props: RefundProps,
): ReactNode {
  if (key === 'trash') return <TrashCard key={key} {...props} />;
  if (key === 'datacenter') return <TowerPanel key={key} {...props} />;
  if (
    key === 'well' ||
    key === 'dog-house' ||
    key === 'dog' ||
    key === 'pier' ||
    key === 'duck' ||
    key === 'fish'
  ) {
    return <OneTimeRow key={key} item={key} {...props} />;
  }
  return null;
}

export function BuildingsPanel(props: RefundProps) {
  const { state } = props;
  const t = useTranslations();
  const [tab, setTab] = useState<BuildingsTab>('farm');
  const refundProps = props;

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => setTab(value as BuildingsTab)}
      className="w-full gap-0"
    >
      <TabsList
        variant="line"
        className="bg-background sticky top-0 z-10 w-full justify-start gap-1 rounded-none border-b px-3 pt-1 pb-1"
      >
        {TABS.map((id) => {
          const hasDot = hasActionableBuildingsTab(state, id);
          return (
            <TabsTrigger
              key={id}
              value={id}
              data-testid={`egg-tower-buildings-tab-${id}`}
              className="flex-1 px-1.5 text-xs"
            >
              <span className="relative">
                {t(`buildings.tabs.${id}`)}
                {hasDot ? (
                  <span
                    className="bg-destructive absolute -top-0.5 -right-2 size-1.5 rounded-full"
                    data-testid={`egg-tower-buildings-tab-${id}-dot`}
                    data-dot="actionable"
                    aria-hidden
                  />
                ) : null}
              </span>
            </TabsTrigger>
          );
        })}
      </TabsList>

      <TabsContent value="farm" className="flex flex-col gap-3 p-3">
        {sortedKeys(state, FARM_TAB_ITEMS).map((key) =>
          renderFarmItem(key, refundProps),
        )}
      </TabsContent>

      <TabsContent value="structures" className="flex flex-col gap-3 p-3">
        {sortedKeys(state, STRUCTURES_TAB_ITEMS).map((key) =>
          renderStructureItem(key, refundProps),
        )}
      </TabsContent>

      <TabsContent value="extras">
        <LampsPanel {...refundProps} />
      </TabsContent>
    </Tabs>
  );
}
