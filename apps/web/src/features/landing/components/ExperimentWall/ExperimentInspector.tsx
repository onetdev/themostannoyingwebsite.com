'use client';

import { cn } from 'cn';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { getExperimentCategory } from '@/core/experiments';
import type { PainPointCatalogItem } from '../../pain-points';
import { PAIN_POINT_CATEGORY_CLASSES } from '../../pain-points';

export interface ExperimentInspectorProps {
  item: PainPointCatalogItem | null;
  active: boolean;
  className: string | undefined;
}

export function ExperimentInspector({
  item,
  active,
  className,
}: ExperimentInspectorProps) {
  const t = useTranslations();
  const reduceMotion = useReducedMotion();

  return (
    <aside className={cn('flex flex-col', className)}>
      <div
        className="border-border bg-card/50 flex h-full min-h-40 flex-col border border-t-0 p-4 sm:min-h-0 lg:border-t lg:border-s-0"
        data-testid="experiment-inspector"
      >
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={item?.key ?? 'empty'}
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="flex flex-1 flex-col gap-3"
          >
            {item ? (
              <>
                <p className="text-muted-foreground font-mono text-[10px] font-bold tracking-[0.2em] uppercase">
                  {t('landing.experiments.inspector.category')}:{' '}
                  {t(getExperimentCategory(item.category).labelKey)} ·{' '}
                  {t(item.shortKey)}
                </p>
                <h3 className="text-base leading-tight font-bold">
                  {t(item.labelKey)}
                </h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {t(item.hintKey)}
                </p>
                <div className="mt-auto flex items-center gap-2">
                  <span
                    className={cn(
                      'size-2 rounded-full',
                      PAIN_POINT_CATEGORY_CLASSES[item.category],
                    )}
                    aria-hidden="true"
                  />
                  <span className="font-mono text-xs font-bold tracking-[0.2em] uppercase">
                    {active
                      ? t('experiments.state.on')
                      : t('experiments.state.off')}
                  </span>
                </div>
              </>
            ) : (
              <p className="text-muted-foreground my-auto max-w-3xl text-sm leading-relaxed">
                {t('landing.experiments.inspector.empty')}
              </p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </aside>
  );
}
