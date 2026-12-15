'use client';

import { Button } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { type ReactNode, useMemo, useState } from 'react';
import {
  EXPERIMENT_REGISTRY,
  type ExperimentKey,
} from '@/platform/experiments';
import { useExperimentPreferencesStore } from '@/stores';
import { ExperimentCard } from './ExperimentCard';
import {
  ExperimentFilter,
  type ExperimentFilterValue,
} from './ExperimentFilter';
import styles from './ExperimentsPage.module.css';

export interface ExperimentsPageProps {
  /** Feature-owned panels keyed by experiment, composed by the app route. */
  extras?: Partial<Record<ExperimentKey, ReactNode>>;
}

export function ExperimentsPage({ extras }: ExperimentsPageProps) {
  const t = useTranslations();
  const [filter, setFilter] = useState<ExperimentFilterValue>('all');
  const flags = useExperimentPreferencesStore((state) => state.flags);
  const isReady = useExperimentPreferencesStore((state) => state.isReady);
  const publicLevel = useExperimentPreferencesStore(
    (state) => state.publicLevel,
  );
  const setFlag = useExperimentPreferencesStore((state) => state.setFlag);
  const allEnable = useExperimentPreferencesStore((state) => state.allEnable);
  const allDisable = useExperimentPreferencesStore((state) => state.allDisable);

  const visibleItems = useMemo(
    () =>
      filter === 'all'
        ? EXPERIMENT_REGISTRY.public
        : EXPERIMENT_REGISTRY.public.filter((item) => item.category === filter),
    [filter],
  );

  return (
    <div
      className="flex flex-col gap-6"
      data-testid="experiments-page"
      data-hydrated={isReady ? 'true' : undefined}
      data-track-section="experiments:page"
    >
      <div className="border-border bg-card/40 flex flex-col gap-4 border p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p
            className="font-mono text-xs font-bold tracking-wider uppercase"
            data-testid="experiments-count"
          >
            {t('experimentsPage.count', {
              active: publicLevel.current,
              total: publicLevel.max,
            })}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={allEnable}
              data-track="experiments:page:enable-all"
            >
              {t('common.action.enableAll')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={allDisable}
              data-track="experiments:page:disable-all"
            >
              {t('common.action.disableAll')}
            </Button>
          </div>
        </div>
        <ExperimentFilter value={filter} onChange={setFilter} />
      </div>

      {visibleItems.length > 0 ? (
        <div className={styles.gridGuides} data-testid="experiments-grid">
          <ul
            className={`border-border m-0 grid list-none grid-cols-1 border-t border-s p-0 md:grid-cols-2 ${styles.horizontalGuides}`}
          >
            {visibleItems.map((item, index) => {
              const active = Boolean(flags[item.key]);
              const extra = extras?.[item.key] ?? null;

              return (
                <li key={item.key} className="h-full">
                  <ExperimentCard
                    item={item}
                    index={index}
                    active={active}
                    extra={extra}
                    onToggle={setFlag}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p
          className="text-muted-foreground text-center text-sm"
          data-testid="experiments-empty"
        >
          {t('experimentsPage.empty')}
        </p>
      )}
    </div>
  );
}
