'use client';

import { Card, Switch } from '@maw/ui-lib';
import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import type { CSSProperties, ReactNode } from 'react';
import {
  getExperimentCategory,
  type PublicExperimentEntry,
} from '@/platform/experiments';
import {
  EXPERIMENT_CARD_ACCENT_CLASSES,
  EXPERIMENT_CARD_GLOW_COLORS,
} from '../../experiment-card';
import styles from './ExperimentCard.module.css';

export interface ExperimentCardProps {
  item: PublicExperimentEntry;
  index: number;
  active: boolean;
  extra?: ReactNode;
  onToggle: (key: PublicExperimentEntry['key'], value: boolean) => void;
}

const GLOW_SWEEP_OFFSET_SECONDS = 1.7;

export function ExperimentCard({
  item,
  index,
  active,
  extra,
  onToggle,
}: ExperimentCardProps) {
  const t = useTranslations();
  const label = t(item.labelKey);
  const category = getExperimentCategory(item.category);
  const showExtra = extra !== undefined && extra !== null;

  return (
    <Card
      className={cn(
        'border-border bg-card/50 relative isolate h-full gap-0 overflow-hidden rounded-none border-0 border-e border-b py-0 transition-colors',
        styles.card,
        active && 'bg-card',
      )}
      data-testid="experiment-card"
      data-pain-point={item.key}
      data-active={active}
    >
      <span
        aria-hidden="true"
        className={styles.glow}
        data-testid="experiment-glow"
        style={
          {
            '--glow-color': EXPERIMENT_CARD_GLOW_COLORS[item.category],
          } as CSSProperties
        }
      >
        <span
          className={styles.glowSweep}
          style={{
            animationDelay: `${(-index * GLOW_SWEEP_OFFSET_SECONDS).toFixed(1)}s`,
          }}
        />
      </span>
      <div className="relative z-10 flex flex-1 flex-col gap-4 p-5 sm:p-6">
        <p className="text-muted-foreground font-mono text-[10px] font-bold tracking-[0.2em] uppercase">
          {t('experimentsPage.card.category')}: {t(category.labelKey)} ·{' '}
          {item.shortCode}
        </p>
        <div className="flex flex-col gap-2">
          <h2 className="text-xl leading-tight font-bold sm:text-2xl">
            {label}
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed sm:text-base">
            {t(item.hintKey)}
          </p>
        </div>
        {showExtra ? (
          <div className="border-border border-t pt-4">{extra}</div>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'size-2 rounded-full',
                EXPERIMENT_CARD_ACCENT_CLASSES[item.category],
              )}
              aria-hidden="true"
            />
            <span className="font-mono text-xs font-bold tracking-[0.2em] uppercase">
              {active ? t('experiments.state.on') : t('experiments.state.off')}
            </span>
          </div>
          <Switch
            checked={active}
            onCheckedChange={(checked) => onToggle(item.key, checked)}
            aria-label={t('experimentsPage.card.toggle', { name: label })}
            data-testid={`experiment-toggle-${item.key}`}
          />
        </div>
      </div>
    </Card>
  );
}
