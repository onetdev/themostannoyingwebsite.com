'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@maw/ui-lib';
import { useState } from 'react';
import type { PanelProps } from '#/components/overlays/shared';
import { useTranslations } from '#/i18n/use-translations';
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
import {
  type DrawerPurchaseId,
  PurchaseCard,
  type PurchaseCardDef,
} from './purchase-card';

const TABS: readonly BuildingsTab[] = ['farm', 'structures', 'extras'];

/**
 * One card per purchase track. Build and upgrade levels share a card; the
 * kitchen, harvester and storage family members are child chips on the row
 * they belong to.
 */
const FARM_CARDS: readonly (PurchaseCardDef & {
  purchaseId: DrawerPurchaseId;
})[] = [
  {
    purchaseId: 'barn',
    row: 'barn',
    testId: 'egg-tower-barn',
    icon: 'warehouse',
    titleKey: 'purchases.barn.title',
    descriptionKey: 'purchases.barn.description',
    child: 'kitchen',
  },
  {
    purchaseId: 'silo',
    row: 'silo',
    testId: 'egg-tower-silo',
    icon: 'warehouse',
    titleKey: 'purchases.silo.title',
    descriptionKey: 'purchases.silo.description',
    child: 'harvester',
  },
  {
    purchaseId: 'cold-cellar',
    row: 'cold-cellar',
    testId: 'egg-tower-cold-cellar',
    icon: 'warehouse',
    titleKey: 'purchases.cold-cellar.title',
    descriptionKey: 'purchases.cold-cellar.description',
  },
  {
    purchaseId: 'chicken-area',
    row: 'chicken-area',
    testId: 'egg-tower-plot-0',
    icon: 'warehouse',
    titleKey: 'purchases.chicken-area.title',
    descriptionKey: 'purchases.chicken-area.description',
    child: 'egg-storage',
  },
  {
    purchaseId: 'cattle-area',
    row: 'cattle-area',
    testId: 'egg-tower-cows-panel',
    icon: 'heart',
    titleKey: 'purchases.cattle-area.title',
    descriptionKey: 'purchases.cattle-area.description',
    child: 'milk-storage',
  },
  {
    purchaseId: 'bakery',
    row: 'bakery',
    testId: 'egg-tower-bakery',
    icon: 'kitchen',
    titleKey: 'purchases.bakery.title',
    descriptionKey: 'purchases.bakery.description',
    child: 'bread-storage',
  },
];

const STRUCTURE_CARDS: readonly (PurchaseCardDef & {
  purchaseId: DrawerPurchaseId;
})[] = [
  {
    purchaseId: 'well',
    row: 'well',
    testId: 'egg-tower-well',
    icon: 'flask',
    titleKey: 'purchases.well.title',
    descriptionKey: 'purchases.well.description',
  },
  {
    purchaseId: 'dog-house',
    row: 'dog-house',
    testId: 'egg-tower-dog-house',
    icon: 'heart',
    titleKey: 'purchases.dog-house.title',
    descriptionKey: 'purchases.dog-house.description',
    child: 'dog',
  },
  {
    purchaseId: 'pier',
    row: 'pier',
    testId: 'egg-tower-pier',
    icon: 'mapMarker',
    titleKey: 'purchases.pier.title',
    descriptionKey: 'purchases.pier.description',
  },
  {
    purchaseId: 'duck',
    row: 'duck',
    testId: 'egg-tower-duck',
    icon: 'heart',
    titleKey: 'purchases.duck.title',
    descriptionKey: 'purchases.duck.description',
  },
  {
    purchaseId: 'fish',
    row: 'fish',
    testId: 'egg-tower-fish',
    icon: 'heart',
    titleKey: 'purchases.fish.title',
    descriptionKey: 'purchases.fish.description',
  },
  {
    purchaseId: 'trash',
    row: 'trash',
    testId: 'egg-tower-trash-panel',
    icon: 'trash',
    titleKey: 'purchases.trash.title',
    descriptionKey: 'purchases.trash.description',
  },
  {
    purchaseId: 'data-center',
    row: 'datacenter',
    testId: 'egg-tower-datacenter',
    icon: 'warehouse',
    titleKey: 'purchases.data-center.title',
    descriptionKey: 'purchases.data-center.description',
  },
];

const CARD_BY_ROW: Record<string, PurchaseCardDef> = Object.fromEntries(
  [...FARM_CARDS, ...STRUCTURE_CARDS].map((card) => [card.row, card]),
);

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

export function BuildingsPanel(props: RefundProps) {
  const { state } = props;
  const t = useTranslations();
  const [tab, setTab] = useState<BuildingsTab>('farm');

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
        {sortedKeys(state, FARM_TAB_ITEMS).map((key) => {
          const def = CARD_BY_ROW[key];
          return def ? <PurchaseCard key={key} {...props} def={def} /> : null;
        })}
      </TabsContent>

      <TabsContent value="structures" className="flex flex-col gap-3 p-3">
        {sortedKeys(state, STRUCTURES_TAB_ITEMS).map((key) => {
          const def = CARD_BY_ROW[key];
          return def ? <PurchaseCard key={key} {...props} def={def} /> : null;
        })}
      </TabsContent>

      <TabsContent value="extras">
        <LampsPanel {...props} />
      </TabsContent>
    </Tabs>
  );
}
