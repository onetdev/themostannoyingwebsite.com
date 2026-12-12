'use client';

import { Button } from '@maw/ui-lib';
import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { usePainPreferencesStore } from '@/stores';
import {
  PAIN_POINT_CATALOG,
  PAIN_POINT_CATEGORIES,
  PAIN_POINT_CATEGORY_CLASSES,
} from '../../pain-points';

/**
 * The abstract experiment grid. Every cell is a real pain-point flag, so the
 * wall is a faster, more playful alternative to the settings switches.
 */
export function ExperimentWall() {
  const t = useTranslations();
  const [inspectedKey, setInspectedKey] = useState<string | null>(null);
  const flags = usePainPreferencesStore((state) => state.flags);
  const publicLevel = usePainPreferencesStore((state) => state.publicLevel);
  const setFlagIndeterminate = usePainPreferencesStore(
    (state) => state.setFlagIndeterminate,
  );
  const allEnable = usePainPreferencesStore((state) => state.allEnable);
  const allDisable = usePainPreferencesStore((state) => state.allDisable);

  const inspectedItem =
    PAIN_POINT_CATALOG.find((item) => item.key === inspectedKey) ?? null;
  const inspectedActive = inspectedItem ? flags[inspectedItem.key] : false;

  return (
    <section
      id="experiments"
      className="border-border col-span-1 scroll-mt-32 border-b py-8 lg:col-span-4 lg:py-10"
      data-testid="experiment-wall"
      data-track-section="content:home:experiments"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground font-mono text-[10px] font-bold tracking-[0.3em] uppercase">
            {t('landing.experiments.eyebrow')}
          </p>
          <h2
            id="experiments-title"
            className="text-3xl font-black tracking-tight sm:text-4xl"
          >
            {t('landing.experiments.title')}
          </h2>
          <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed md:text-base">
            {t('landing.experiments.description')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground mr-1 font-mono text-[10px] font-bold tracking-[0.2em] uppercase tabular-nums">
            {t('landing.experiments.count', {
              active: publicLevel.current,
              total: publicLevel.max,
            })}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={allEnable}
            data-track="content:home:experiments:all-on"
          >
            {t('landing.experiments.actions.enableAll')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={allDisable}
            data-track="content:home:experiments:all-off"
          >
            {t('landing.experiments.actions.disableAll')}
          </Button>
        </div>
      </div>

      <div
        className="text-muted-foreground mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[10px] tracking-wider uppercase"
        data-testid="experiment-legend"
      >
        <span className="font-bold">{t('landing.experiments.legend')}</span>
        {PAIN_POINT_CATEGORIES.map((category) => (
          <span key={category} className="flex items-center gap-1.5">
            <span
              className={cn(
                'size-2 rounded-[1px]',
                PAIN_POINT_CATEGORY_CLASSES[category],
              )}
              aria-hidden="true"
            />
            {t(`landing.experiments.categories.${category}`)}
          </span>
        ))}
      </div>

      <fieldset
        aria-labelledby="experiments-title"
        className="m-0 mt-4 grid min-w-0 grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-1.5 border-0 p-0"
      >
        {PAIN_POINT_CATALOG.map((item, index) => {
          const active = flags[item.key];
          const label = `${t(item.labelKey)} — ${
            active
              ? t('landing.experiments.state.on')
              : t('landing.experiments.state.off')
          }`;

          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={active}
              aria-label={label}
              title={t(item.labelKey)}
              onClick={() => {
                setFlagIndeterminate(item.key, !active);
                setInspectedKey(item.key);
              }}
              onMouseEnter={() => setInspectedKey(item.key)}
              onFocus={() => setInspectedKey(item.key)}
              className={cn(
                'group relative flex aspect-square min-h-11 flex-col justify-between overflow-hidden rounded-sm border p-1.5 text-start transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card/40 text-muted-foreground hover:border-primary/60 hover:bg-accent hover:text-foreground',
              )}
              data-testid="experiment-cell"
              data-pain-point={item.key}
              data-active={active}
            >
              <span
                className={cn(
                  'absolute inset-x-0 top-0 h-0.5',
                  PAIN_POINT_CATEGORY_CLASSES[item.category],
                )}
                aria-hidden="true"
              />
              <span className="font-mono text-[10px] leading-none opacity-60">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="font-mono text-[10px] leading-none font-bold tracking-wide">
                {t(item.shortKey)}
              </span>
            </button>
          );
        })}
      </fieldset>

      <div
        className="border-border bg-card/50 mt-3 flex min-h-28 flex-col justify-center gap-3 rounded-sm border p-3 md:min-h-24 md:flex-row md:items-center md:justify-between md:p-4"
        data-testid="experiment-inspector"
      >
        {inspectedItem ? (
          <>
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-muted-foreground font-mono text-[10px] font-bold tracking-[0.2em] uppercase">
                {t('landing.experiments.inspector.category')}:{' '}
                {t(`landing.experiments.categories.${inspectedItem.category}`)}{' '}
                · {t(inspectedItem.shortKey)}
              </p>
              <h3 className="text-base leading-tight font-bold">
                {t(inspectedItem.labelKey)}
              </h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {t(inspectedItem.hintKey)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span
                className={cn(
                  'size-2 rounded-full',
                  PAIN_POINT_CATEGORY_CLASSES[inspectedItem.category],
                )}
                aria-hidden="true"
              />
              <span className="font-mono text-xs font-bold tracking-[0.2em] uppercase">
                {inspectedActive
                  ? t('landing.experiments.state.on')
                  : t('landing.experiments.state.off')}
              </span>
            </div>
          </>
        ) : (
          <p className="text-muted-foreground max-w-3xl text-sm leading-relaxed">
            {t('landing.experiments.inspector.empty')}
          </p>
        )}
      </div>

      <p className="text-muted-foreground mt-3 font-mono text-[10px] leading-relaxed tracking-wider">
        {t('landing.experiments.note')}
      </p>
    </section>
  );
}
