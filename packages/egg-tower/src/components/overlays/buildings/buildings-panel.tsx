'use client';

import type { PanelProps } from '#/components/overlays/shared';
import { PlotList, UpgradeList } from '#/components/overlays/upgrade-list';
import { useTranslations } from '#/i18n/use-translations';
import { CowsPanel } from './cows-panel';
import { LampsPanel } from './lamps-panel';
import { MarketingPanel } from './marketing-panel';
import { OneTimePanel } from './one-time-panel';
import { BreadStorageTiers, EggStorageTiers } from './storage-tiers';
import { TowerPanel } from './tower-panel';

export * from './constants';
export { CowsPanel } from './cows-panel';
export { LampsPanel } from './lamps-panel';
export { MarketingPanel } from './marketing-panel';
export { OneTimePanel } from './one-time-panel';
export {
  BreadStorageTiers,
  EggStorageTiers,
  MilkStorageTiers,
} from './storage-tiers';
export { TowerPanel } from './tower-panel';

export function BuildingsPanel({
  state,
  onRefundPad,
}: PanelProps & { onRefundPad?: (stationId: string) => void }) {
  const t = useTranslations();

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.coops')}</h3>
        <PlotList state={state} onRefundPad={onRefundPad} />
        {state.buildings.chickenArea ? (
          <EggStorageTiers state={state} onRefundPad={onRefundPad} />
        ) : null}
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.cattleArea')}</h3>
        <CowsPanel state={state} onRefundPad={onRefundPad} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.bakery')}</h3>
        <BreadStorageTiers state={state} onRefundPad={onRefundPad} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          {t('buildings.oneTimeBuildings')}
        </h3>
        <OneTimePanel state={state} onRefundPad={onRefundPad} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.marketing')}</h3>
        <MarketingPanel state={state} onRefundPad={onRefundPad} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.lamps')}</h3>
        <LampsPanel state={state} onRefundPad={onRefundPad} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.upgrades')}</h3>
        <UpgradeList state={state} onRefundPad={onRefundPad} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.datacenter')}</h3>
        <TowerPanel state={state} onRefundPad={onRefundPad} />
      </section>
    </div>
  );
}
