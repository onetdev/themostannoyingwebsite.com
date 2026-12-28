'use client';

import type { PanelProps } from '#/components/overlays/shared';
import { useTranslations } from '#/i18n/use-translations';
import { FateBar } from './fate-bar';
import { FunnelBars, MilkFunnelBars } from './funnel';
import { ProgressionChart } from './history-chart';
import { MilkStatTiles, StatTiles } from './stat-tiles';

export { FateBar } from './fate-bar';
export { formatElapsed, toChartData } from './format';
export { FunnelBars, MilkFunnelBars } from './funnel';
export { ProgressionChart } from './history-chart';
export { MilkStatTiles, StatTiles } from './stat-tiles';

export function ProgressPanel({ state }: PanelProps) {
  const t = useTranslations();
  const history = state.statsHistory ?? [];

  return (
    <div className="flex flex-col gap-4 text-xs">
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('progress.historyTitle')}</h3>
        <ProgressionChart history={history} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('progress.funnelTitle')}</h3>
        <FunnelBars state={state} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          {t('progress.milkFunnelTitle')}
        </h3>
        <MilkFunnelBars state={state} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('progress.fateTitle')}</h3>
        <FateBar state={state} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          {t('progress.milkStatsTitle')}
        </h3>
        <MilkStatTiles state={state} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('progress.moreStats')}</h3>
        <StatTiles state={state} />
      </section>
    </div>
  );
}
